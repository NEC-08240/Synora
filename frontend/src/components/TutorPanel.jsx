import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { stateAfterErrorFrame, tutorSendAction } from '../uiState.js';
import { btn, input } from './Shell.jsx';

const CONNECT_TIMEOUT_MS = 15000;
const REPLY_TIMEOUT_MS = 60000; // idle limit: re-armed on every text frame

/** Detaches handlers before closing so a discarded socket cannot update state afterwards. */
function closeSocket(ws) {
  if (!ws) return;
  ws.onmessage = null;
  ws.onclose = null;
  ws.onerror = null;
  ws.close();
}

/** Workspace right pane: text chat with the AI tutor over the relay (docs/technical/ai-session-protocol.md). */
export default function TutorPanel({ lessonId }) {
  const [messages, setMessages] = useState([]); // { id, role: 'user' | 'ai', text }
  const [draft, setDraft] = useState('');
  const [state, setState] = useState('idle'); // idle | connecting | ready | replying | closed | error
  const [notice, setNotice] = useState('');
  const socket = useRef(null);
  const nextId = useRef(0);
  const timer = useRef(null);
  const attempt = useRef(0); // bumped on every connect/fail/unmount so stale async steps bail out
  const pending = useRef(null); // first message typed before the socket is ready; sent on 'ready'

  useEffect(() => () => {
    clearTimeout(timer.current);
    attempt.current++;
    closeSocket(socket.current);
  }, []);

  const append = (role, text) => setMessages((m) => [...m, { id: nextId.current++, role, text }]);
  const markLastDone = () => setMessages((m) => (m.length ? [...m.slice(0, -1), { ...m[m.length - 1], done: true }] : m));
  const stopTimer = () => clearTimeout(timer.current);

  const fail = (message) => {
    stopTimer();
    attempt.current++;
    pending.current = null; // draft stays in the input, so the student can retry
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
    socket.current.send(JSON.stringify({ type: 'user_text', text }));
    setState('replying');
    armReplyTimer();
  };

  const onFrame = (frame) => {
    if (frame.type === 'ready') {
      stopTimer();
      setState('ready');
      const queued = pending.current;
      if (queued) {
        pending.current = null;
        setDraft((d) => (d === queued ? '' : d));
        sendText(queued);
      }
    } else if (frame.type === 'text') {
      setState('replying');
      armReplyTimer();
      setMessages((m) => {
        const last = m[m.length - 1];
        return last?.role === 'ai' && !last.done
          ? [...m.slice(0, -1), { ...last, text: last.text + frame.delta }]
          : [...m, { id: nextId.current++, role: 'ai', text: frame.delta }];
      });
    } else if (frame.type === 'turn_complete') {
      stopTimer();
      setState('ready');
      markLastDone();
    } else if (frame.type === 'error') {
      stopTimer(); // otherwise the stale reply timer later replaces this message with "stopped replying"
      setState(stateAfterErrorFrame);
      markLastDone();
      setNotice(frame.message);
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
      ws.onclose = () => {
        stopTimer();
        setState('closed');
        markLastDone();
      };
      ws.onerror = () => setNotice('The tutor connection dropped. Reconnect and ask again.');
    } catch (e) {
      if (!isCurrent()) return;
      stopTimer();
      setNotice(e.message);
      setState('closed');
    }
  };

  const send = (e) => {
    e.preventDefault();
    const text = draft.trim();
    const action = tutorSendAction(state, text);
    if (action === 'send') {
      setDraft('');
      sendText(text);
    } else if (action === 'connect') {
      pending.current = text; // the draft stays visible until 'ready' sends it
      connect();
    }
  };

  // No socket until the student types or focuses the input (saves Gemini quota on page load).
  const startOnFocus = () => {
    if (state === 'idle') connect();
  };
  const retryLabel = { closed: 'Reconnect tutor', error: 'Retry tutor' }[state];
  const sendDisabled = tutorSendAction(state, draft.trim()) === 'none';

  return (
    <section className="flex h-full min-h-0 flex-col" aria-label="Synora AI tutor">
      <h2 className="border-b border-border bg-surface px-4 py-3 text-sm font-semibold">Synora AI tutor</h2>
      <div className="min-h-0 flex-1 space-y-3 overflow-auto p-4 text-sm" aria-live="polite">
        {messages.length === 0 && <p className="text-muted">Ask a question about this lesson. The tutor connects when you send your first message.</p>}
        {messages.map((m) => (
          <p key={m.id} className={`whitespace-pre-wrap max-w-[85%] rounded-2xl px-3.5 py-2.5 leading-relaxed ${m.role === 'user' ? 'ml-auto rounded-br-md bg-primary text-white' : 'mr-auto rounded-bl-md border border-border bg-surface'}`}>
            {m.text}
          </p>
        ))}
        {notice && <p role="alert" className="alert">{notice}</p>}
      </div>
      {retryLabel ? (
        <button onClick={connect} className={`${btn} m-3`}>{retryLabel}</button>
      ) : (
        <form onSubmit={send} className="flex gap-2 border-t border-border bg-surface p-3">
          <input
            aria-label="Message to the tutor"
            className={input}
            maxLength={4000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onFocus={startOnFocus}
            placeholder={state === 'connecting' ? 'Connecting…' : 'Type your question'}
          />
          <button className={btn} disabled={sendDisabled}>Send</button>
        </form>
      )}
    </section>
  );
}
