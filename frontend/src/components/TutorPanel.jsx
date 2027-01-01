import { Mic, SendHorizontal, Square } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { stateAfterErrorFrame, tutorSendAction } from '../uiState.js';
import { REPLY_RATE, base64ToFloat32, bytesToBase64, markLastDone as doneLast, messagesAfterFrame, micErrorMessage, orbState, scheduleAt, stopsPlayback, toPcm16, voiceStatus } from '../voice.js';
import Orb from './Orb.jsx';
import { Button } from '@/components/ui/button';
import { btn, input } from './Shell.jsx';

const CONNECT_TIMEOUT_MS = 15000;
const REPLY_TIMEOUT_MS = 60000; // idle limit: re-armed on every text or audio frame, never on the student's own transcript
const MIC_EXPLAINED_KEY = 'synora_mic_explained';
const MAX_EARLY_CHUNKS = 50; // 2 s of 40 ms mic chunks held while the socket connects, so the first words are not lost
const canUseMic = typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && 'AudioWorkletNode' in window;

/** Detaches handlers before closing so a discarded socket cannot update state afterwards. */
function closeSocket(ws) {
  if (!ws) return;
  ws.onmessage = null;
  ws.onclose = null;
  ws.onerror = null;
  ws.close();
}

/** Workspace right pane: text and voice chat with the AI tutor over the relay (docs/technical/ai-session-protocol.md). */
export default function TutorPanel({ lessonId, lessonTitle, focusOnMount = false, contextRef = null }) {
  const [messages, setMessages] = useState([]); // { id, role: 'user' | 'ai', text }
  const [draft, setDraft] = useState('');
  const [state, setState] = useState('idle'); // idle | connecting | ready | replying | closed | error
  const [notice, setNotice] = useState('');
  const socket = useRef(null);
  const nextId = useRef(0);
  const timer = useRef(null);
  const attempt = useRef(0); // bumped on every connect/fail/unmount so stale async steps bail out
  const pending = useRef(null); // first message typed before the socket is ready; sent on 'ready'
  const [micOn, setMicOn] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [explainer, setExplainer] = useState(false);
  const sectionRef = useRef(null);
  // Opened from the hub's "Talk to Synora": move focus to the tutor, not its input (focusing the input opens a session).
  useEffect(() => { if (focusOnMount) sectionRef.current?.focus(); }, [focusOnMount]);
  const audioCtx = useRef(null); // one AudioContext for mic capture and reply playback
  const mic = useRef(null); // { stream, node, source }
  const ready = useRef(false); // socket has said 'ready': mic chunks before that wait in `early`
  const early = useRef([]); // mic frames captured before 'ready', flushed on 'ready'
  const micGen = useRef(0); // bumped by stopMic so a getUserMedia still pending when the student stops is released
  const playback = useRef({ sources: new Set(), at: 0 });

  const stopPlayback = () => {
    playback.current.sources.forEach((s) => { s.onended = null; s.stop(); });
    playback.current = { sources: new Set(), at: 0 };
    setPlaying(false);
  };

  const playChunk = (b64) => {
    const ctx = audioCtx.current;
    if (!ctx) return; // no user gesture yet created the context (text-only use): the transcript still shows
    const samples = base64ToFloat32(b64);
    if (!samples.length) return;
    const buffer = ctx.createBuffer(1, samples.length, REPLY_RATE);
    buffer.copyToChannel(samples, 0);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    if (ctx.state === 'suspended') ctx.resume();
    const q = playback.current;
    q.at = scheduleAt(q.at, ctx.currentTime);
    src.start(q.at);
    q.at += buffer.duration;
    q.sources.add(src);
    src.onended = () => {
      q.sources.delete(src);
      if (!q.sources.size) setPlaying(false);
    };
    setPlaying(true);
  };

  const stopMic = () => {
    micGen.current++;
    early.current = [];
    const m = mic.current;
    mic.current = null;
    if (m) {
      m.node.port.onmessage = null;
      m.stream.getTracks().forEach((t) => { t.onended = null; });
      m.source.disconnect();
      m.node.disconnect();
      m.stream.getTracks().forEach((t) => t.stop());
      if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify({ type: 'audio_end' }));
    }
    setMicOn(false);
  };

  useEffect(() => () => {
    clearTimeout(timer.current);
    attempt.current++;
    stopMic();
    closeSocket(socket.current);
    audioCtx.current?.close();
  }, []);

  const append = (role, text) => setMessages((m) => [...m, { id: nextId.current++, role, text, done: role === 'user' }]);
  const markLastDone = () => setMessages(doneLast);
  const stopTimer = () => clearTimeout(timer.current);

  const fail = (message) => {
    stopTimer();
    attempt.current++;
    pending.current = null; // draft stays in the input, so the student can retry
    ready.current = false;
    stopMic();
    stopPlayback();
    closeSocket(socket.current);
    socket.current = null;
    markLastDone();
    setNotice(message);
    setState('error');
  };

  const armReplyTimer = () => {
    stopTimer();
    timer.current = setTimeout(() => fail('The tutor stopped replying. Retry to start a new session.'), REPLY_TIMEOUT_MS);
  };

  const sendText = (text) => {
    append('user', text);
    socket.current.send(JSON.stringify({ type: 'user_text', text, context: contextRef?.current ?? '' }));
    setState('replying');
    armReplyTimer();
  };

  const onFrame = (frame) => {
    if (stopsPlayback(frame)) stopPlayback();
    if (frame.type === 'text' || frame.type === 'input_text' || frame.type === 'interrupted') {
      setMessages((m) => messagesAfterFrame(m, frame, nextId.current++));
    }
    if (frame.type === 'ready') {
      stopTimer();
      ready.current = true;
      setState('ready');
      early.current.forEach((f) => socket.current?.send(f));
      early.current = [];
      const queued = pending.current;
      if (queued) {
        pending.current = null;
        setDraft((d) => (d === queued ? '' : d));
        sendText(queued);
      }
    } else if (frame.type === 'text' || frame.type === 'audio') {
      setState('replying');
      armReplyTimer();
      if (frame.type === 'audio') playChunk(frame.data);
    } else if (frame.type === 'turn_complete') {
      stopTimer();
      setState('ready');
      markLastDone();
    } else if (frame.type === 'error') {
      stopTimer(); // otherwise the stale reply timer later replaces this message with "stopped replying"
      setState(stateAfterErrorFrame);
      markLastDone();
      setNotice(frame.message);
      if (frame.code === 'audio_limit') stopMic();
    }
  };

  const connect = async () => {
    const current = ++attempt.current;
    const isCurrent = () => current === attempt.current;
    setState('connecting');
    setNotice('');
    stopTimer();
    timer.current = setTimeout(() => fail('The tutor is taking too long to connect.'), CONNECT_TIMEOUT_MS);
    try {
      const session = await api('POST', '/ai/sessions', { lessonId });
      if (!isCurrent()) return;
      if (!session.available) {
        stopTimer();
        stopMic();
        setNotice('The AI tutor is not switched on yet. Ask your faculty, or carry on with the lesson.');
        setState('closed');
        return;
      }
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}${session.wsPath}`);
      socket.current = ws;
      ws.onmessage = (e) => {
        let frame;
        try {
          frame = JSON.parse(e.data);
        } catch {
          return; // malformed frame: ignore it rather than crash the pane
        }
        onFrame(frame);
      };
      ws.onclose = (e) => {
        if (e.reason === 'idle') setNotice('The tutor closed after a while without activity. Reconnect to continue.');
        stopTimer();
        ready.current = false;
        stopMic();
        stopPlayback();
        setState('closed');
        markLastDone();
      };
      ws.onerror = () => setNotice('The tutor connection dropped. Reconnect and ask again.');
    } catch (e) {
      if (!isCurrent()) return;
      stopTimer();
      stopMic();
      setNotice(e.message);
      setState('closed');
    }
  };

  const send = (e) => {
    e.preventDefault();
    const text = draft.trim();
    const action = tutorSendAction(state, text);
    if (action !== 'none' && 'AudioContext' in window) ensureAudio(); // a Send click is a user gesture, so typed questions get spoken replies too
    if (action === 'send') {
      setDraft('');
      sendText(text);
    } else if (action === 'connect') {
      pending.current = text; // the draft stays visible until 'ready' sends it
      connect();
    }
  };

  /** Created or resumed inside a click handler so autoplay rules cannot leave it suspended. */
  const ensureAudio = () => {
    if (!audioCtx.current) audioCtx.current = new AudioContext();
    audioCtx.current.resume();
    return audioCtx.current;
  };

  const startMic = async () => {
    setExplainer(false);
    setNotice('');
    const ctx = ensureAudio();
    stopPlayback();
    if (state === 'idle') connect();
    const gen = ++micGen.current;
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      await ctx.audioWorklet.addModule(`${import.meta.env.BASE_URL}mic-worklet.js`);
      if (gen !== micGen.current) throw new DOMException('Mic stopped while starting', 'AbortError');
      const source = ctx.createMediaStreamSource(stream);
      const node = new AudioWorkletNode(ctx, 'mic-capture');
      node.port.onmessage = (e) => {
        const frame = JSON.stringify({ type: 'audio', data: bytesToBase64(toPcm16(e.data, ctx.sampleRate)) });
        const ws = socket.current;
        if (ready.current && ws?.readyState === WebSocket.OPEN) ws.send(frame);
        else if (!ready.current && early.current.length < MAX_EARLY_CHUNKS) early.current.push(frame);
      };
      source.connect(node);
      node.connect(ctx.destination); // the worklet outputs silence; connecting keeps it processing
      stream.getTracks().forEach((t) => {
        t.onended = () => { // device unplugged or revoked
          stopMic();
          setNotice('The microphone was disconnected. You can keep typing, or press Mic to try again.');
        };
      });
      mic.current = { stream, node, source };
      setMicOn(true);
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop()); // never leave the mic light on after a failed start
      if (gen === micGen.current) setNotice(micErrorMessage(e?.name));
    }
  };

  const toggleMic = () => {
    if (micOn) return stopMic();
    if (localStorage.getItem(MIC_EXPLAINED_KEY)) return startMic();
    setExplainer(true);
  };

  const acceptExplainer = () => {
    localStorage.setItem(MIC_EXPLAINED_KEY, '1');
    startMic();
  };

  // No socket until the student types or focuses the input (saves Gemini quota on page load).
  const startOnFocus = () => {
    if (state === 'idle') connect();
  };
  function endSession() {
    fail(''); // full teardown, without the error notice
    setState('closed');
  }

  const retryLabel = { closed: 'Reconnect tutor', error: 'Retry tutor' }[state];
  const sendDisabled = tutorSendAction(state, draft.trim()) === 'none';
  const status = voiceStatus({ micOn, playing, state });

  return (
    <section ref={sectionRef} tabIndex={-1} className="flex h-full min-h-0 flex-col focus:outline-none" aria-label="Synora AI tutor">
      <div className="flex items-center gap-4 border-b border-border bg-card px-4 py-4">
        <Orb state={orbState({ micOn, playing, state })} size={56} />
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold">Synora AI tutor</h2>
          {lessonTitle && <p className="truncate text-xs text-muted-foreground">Talking about: <span className="font-medium text-text">{lessonTitle}</span></p>}
        </div>
        <span role="status" className="text-xs font-medium text-muted-foreground">{status}</span>
        {['connecting', 'ready', 'replying'].includes(state) && (
          <Button type="button" variant="outline" size="sm" onClick={endSession}>End session</Button>
        )}
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-auto p-4 text-sm" aria-live="polite">
        {messages.length === 0 && <p className="text-muted-foreground">Ask a question about this lesson. The tutor connects when you send your first message.</p>}
        {messages.map((m) => (
          <p key={m.id} className={`whitespace-pre-wrap max-w-[85%] rounded-2xl px-3.5 py-2.5 leading-relaxed ${m.role === 'user' ? 'ml-auto rounded-br-md bg-foreground text-white' : 'mr-auto rounded-bl-md bg-muted'}`}>
            {m.text}
          </p>
        ))}
        {notice && <p role="alert" className="alert">{notice}</p>}
        {explainer && (
          <div className="rounded-[var(--radius-card)] border border-border bg-card p-3" role="group" aria-labelledby="mic-explainer-title">
            <p id="mic-explainer-title" className="font-semibold">Talk to the tutor</p>
            <p className="mt-1 text-muted-foreground">
              Your browser will ask for the microphone next. Synora listens only while the mic button is on. Your voice goes to Google Gemini to
              answer you and is not stored by Synora.
            </p>
            <div className="mt-3 flex gap-2">
              <button type="button" className={btn} onClick={acceptExplainer}>Continue</button>
              <button type="button" className="rounded-lg px-3 py-2 text-sm underline" onClick={() => setExplainer(false)}>Not now</button>
            </div>
          </div>
        )}
      </div>
      {retryLabel ? (
        <button onClick={connect} className={`${btn} m-3`}>{retryLabel}</button>
      ) : (
        <>
        {contextRef && <p className="border-t border-border bg-card px-3 pt-2 text-xs text-muted-foreground">Typed questions include the code in your editor and the last run error.</p>}
        <form onSubmit={send} className="flex gap-2 bg-card p-3">
          <input
            aria-label="Message to the tutor"
            className={input}
            maxLength={4000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onFocus={startOnFocus}
            placeholder={state === 'connecting' ? 'Connecting…' : 'Type your question'}
          />
          {canUseMic && (
            <button
              type="button"
              className={micOn ? 'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-destructive px-3 text-sm font-semibold text-white hover:brightness-110' : 'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-input-border bg-card px-3 text-sm font-semibold text-foreground hover:bg-muted disabled:opacity-50'}
              aria-pressed={micOn}
              aria-label={micOn ? 'Stop talking to the tutor' : 'Talk to the tutor'}
              onClick={toggleMic}
              disabled={state === 'connecting' && !micOn}
            >
              {micOn ? <Square aria-hidden="true" className="size-3.5" /> : <Mic aria-hidden="true" className="size-4" />}{micOn ? 'Stop mic' : 'Mic'}
            </button>
          )}
          <button className={`${btn} shrink-0`} disabled={sendDisabled}><SendHorizontal aria-hidden="true" />Send</button>
        </form>
        </>
      )}
    </section>
  );
}
