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

/** Barge-in: the student talking (or the model saying it was interrupted) stops reply playback at once. */
export const stopsPlayback = (frame) => ['interrupted', 'input_text', 'error'].includes(frame.type);

/** Mic block at the device rate -> 16 kHz PCM16 little-endian bytes; box-averages each output sample (also handles 44.1 kHz). */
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
