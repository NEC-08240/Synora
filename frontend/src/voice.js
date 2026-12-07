// Pure voice helpers for the tutor (frame -> transcript, PCM conversion, status text), kept out of the component so node:test covers them.
export const MIC_RATE = 16000; // what the relay forwards to Gemini (audio/pcm;rate=16000)
export const REPLY_RATE = 24000; // Gemini Live reply audio

/** Streams a delta into the last unfinished bubble of `role`, or starts a new bubble. */
export function appendDelta(messages, role, delta, id) {
  const last = messages[messages.length - 1];
  return last?.role === role && !last.done
    ? [...messages.slice(0, -1), { ...last, text: last.text + delta }]
    : [...messages, { id, role, text: delta }];
}

export const markLastDone = (m) => (m.length ? [...m.slice(0, -1), { ...m[m.length - 1], done: true }] : m);

/** Transcript after a relay frame: model text into the tutor bubble, the student's speech into a student bubble. */
export function messagesAfterFrame(messages, frame, id) {
  if (frame.type === 'text') return appendDelta(messages, 'ai', frame.delta, id);
  if (frame.type === 'input_text') return appendDelta(messages, 'user', frame.delta, id);
  if (frame.type === 'turn_complete' || frame.type === 'interrupted' || frame.type === 'error') return markLastDone(messages);
  return messages;
}

/**
 * Barge-in: only Gemini's own `interrupted` stops reply playback. The student's transcript (input_text) arrives
 * asynchronously, often after the reply has started, and non-fatal errors are not barge-in; fatal ones close the socket.
 */
export const stopsPlayback = (frame) => frame.type === 'interrupted';

export const JITTER_LEAD_S = 0.12; // buffered before the first chunk (or after an underrun) so network jitter does not cause gaps

/** Start time for the next reply buffer: back-to-back with the queue, or `lead` ahead of now when the queue ran dry. */
export const scheduleAt = (queuedUntil, now, lead = JITTER_LEAD_S) => (queuedUntil > now ? queuedUntil : now + lead);

/** User-facing text for a getUserMedia / mic start failure, by DOMException name. */
export function micErrorMessage(name) {
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'Microphone access is blocked. Allow it in the browser address bar, or keep typing.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No microphone was found. Plug one in and try again, or keep typing.';
  if (name === 'NotReadableError' || name === 'AbortError') return 'The microphone is in use by another app or could not be opened. Close the other app and try again, or keep typing.';
  return 'The microphone could not start. You can keep typing.';
}

/** Mic block at the device rate -> 16 kHz PCM16 little-endian bytes; box-averages each output sample. Blocks are 40 ms, a whole number of output samples at common rates, so no phase carries between blocks. */
export function toPcm16(samples, inRate, outRate = MIC_RATE) {
  const ratio = inRate / outRate;
  const n = Math.floor(samples.length / ratio);
  const view = new DataView(new ArrayBuffer(n * 2));
  for (let i = 0; i < n; i++) {
    const from = Math.floor(i * ratio);
    const to = Math.max(from + 1, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = from; j < to; j++) sum += samples[j];
    const v = Math.max(-1, Math.min(1, sum / (to - from)));
    view.setInt16(i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true);
  }
  return new Uint8Array(view.buffer);
}

export function bytesToBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Base64 PCM16 little-endian (Gemini reply audio) -> Float32 samples for an AudioBuffer. */
export function base64ToFloat32(b64) {
  const bin = atob(b64);
  const out = new Float32Array(bin.length >> 1);
  for (let i = 0; i < out.length; i++) {
    const v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8);
    out[i] = (v >= 0x8000 ? v - 0x10000 : v) / 0x8000;
  }
  return out;
}

/** Status line under the orb; '' when voice is not in use. */
/** Orb look: speaking > error > thinking (connecting or a reply on its way, typed or spoken) > listening > idle. */
export const orbState = ({ micOn, playing, state }) =>
  playing ? 'speaking' : state === 'error' ? 'error' : state === 'connecting' || state === 'replying' ? 'thinking' : micOn ? 'listening' : 'idle';

export const voiceStatus =({ micOn, playing, state }) =>
  playing ? 'Speaking' : micOn && state === 'connecting' ? 'Connecting…' : state === 'replying' && micOn ? 'Thinking' : micOn ? 'Listening' : '';
