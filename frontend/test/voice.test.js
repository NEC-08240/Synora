import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JITTER_LEAD_S, appendDelta, base64ToFloat32, bytesToBase64, messagesAfterFrame, micErrorMessage, scheduleAt, stopsPlayback, toPcm16, voiceStatus } from '../src/voice.js';

test('input transcript and model text stream into separate bubbles in order', () => {
  let m = [];
  let id = 0;
  for (const f of [
    { type: 'input_text', delta: 'what is ' },
    { type: 'input_text', delta: 'a pointer' },
    { type: 'text', delta: 'An address' },
    { type: 'text', delta: ' in memory.' },
    { type: 'turn_complete' },
    { type: 'text', delta: 'Next' },
  ]) m = messagesAfterFrame(m, f, id++);
  assert.deepEqual(m.map(({ role, text, done }) => ({ role, text, done: !!done })), [
    { role: 'user', text: 'what is a pointer', done: false },
    { role: 'ai', text: 'An address in memory.', done: true },
    { role: 'ai', text: 'Next', done: false },
  ]);
});

test('an interruption closes the tutor bubble so the next speech starts fresh', () => {
  let m = appendDelta([], 'ai', 'Long answ', 1);
  m = messagesAfterFrame(m, { type: 'interrupted' }, 2);
  m = messagesAfterFrame(m, { type: 'text', delta: 'Sure' }, 3);
  assert.deepEqual(m.map((x) => x.text), ['Long answ', 'Sure']);
});

test('audio, ready and unknown frames leave the transcript alone', () => {
  const m = [{ id: 1, role: 'ai', text: 'x' }];
  for (const type of ['audio', 'ready', 'mystery']) assert.equal(messagesAfterFrame(m, { type, data: 'AAAA' }, 2), m);
});

test('barge-in: only an interrupted frame stops playback; a late student transcript or a non-fatal error does not', () => {
  assert.equal(stopsPlayback({ type: 'interrupted' }), true);
  for (const type of ['input_text', 'error', 'audio', 'text', 'turn_complete', 'ready']) assert.equal(stopsPlayback({ type }), false, type);
});

test('40 ms mic blocks at any context rate (incl. 8/16 kHz Bluetooth) become exactly 640 samples of 16 kHz PCM16', () => {
  for (const rate of [8000, 11025, 16000, 22050, 24000, 32000, 44100, 48000, 96000]) {
    const block = Math.round(rate / 25); // as mic-worklet.js
    assert.equal(toPcm16(new Float32Array(block).fill(0.5), rate).length, 1280, `${rate} Hz`);
  }
  const view = new DataView(toPcm16(Float32Array.from([1, 1, 1, -1, -1, -1, 2, 2, 2]), 48000).buffer);
  assert.deepEqual([view.getInt16(0, true), view.getInt16(2, true), view.getInt16(4, true)], [32767, -32768, 32767], 'clipped, little-endian');
});

test('resampling keeps a 440 Hz tone at 440 Hz and its level (no pitch shift, no dropped samples)', () => {
  const tone = Float32Array.from({ length: 1920 }, (_, i) => Math.sin((2 * Math.PI * 440 * i) / 48000));
  const view = new DataView(toPcm16(tone, 48000).buffer);
  const out = Array.from({ length: 640 }, (_, i) => view.getInt16(i * 2, true) / 0x7fff);
  let crossings = 0;
  for (let i = 1; i < out.length; i++) if (out[i - 1] < 0 && out[i] >= 0) crossings++;
  assert.ok(crossings >= 17 && crossings <= 18, `440 Hz over 40 ms has ~17.6 upward crossings, got ${crossings}`);
  assert.ok(Math.max(...out) > 0.95, 'amplitude kept');
});

test('reply scheduler: first chunk waits a jitter lead, later chunks butt up with no gap or overlap, an underrun re-buffers', () => {
  assert.equal(scheduleAt(0, 5), 5 + JITTER_LEAD_S, 'fresh start');
  let at = scheduleAt(0, 5);
  const start2 = scheduleAt((at += 0.04), 5.01);
  assert.equal(start2, at, 'queued chunk starts exactly where the previous ends');
  assert.equal(scheduleAt(6, 7), 7 + JITTER_LEAD_S, 'queue ran dry: lead again instead of starting in the past');
});

test('mic errors give the student a specific message', () => {
  assert.match(micErrorMessage('NotAllowedError'), /blocked/);
  assert.match(micErrorMessage('NotFoundError'), /No microphone/);
  assert.match(micErrorMessage('NotReadableError'), /in use/);
  assert.match(micErrorMessage('TypeError'), /could not start/);
});

test('PCM16 base64 round-trips to Float32 for playback', () => {
  const bytes = new Uint8Array(new Int16Array([0, 16384, -32768, 32767]).buffer);
  const out = base64ToFloat32(bytesToBase64(bytes));
  assert.deepEqual(Array.from(out), [0, 0.5, -1, 32767 / 32768]);
});

test('status text follows the voice state', () => {
  assert.equal(voiceStatus({ micOn: false, playing: false, state: 'ready' }), '');
  assert.equal(voiceStatus({ micOn: true, playing: false, state: 'connecting' }), 'Connecting…');
  assert.equal(voiceStatus({ micOn: true, playing: false, state: 'ready' }), 'Listening');
  assert.equal(voiceStatus({ micOn: true, playing: false, state: 'replying' }), 'Thinking');
  assert.equal(voiceStatus({ micOn: false, playing: true, state: 'replying' }), 'Speaking');
});

test('orbState: speaking wins, error is still, typed replies think, open mic listens', async () => {
  const { orbState } = await import('../src/voice.js');
  assert.equal(orbState({ micOn: true, playing: true, state: 'replying' }), 'speaking');
  assert.equal(orbState({ micOn: false, playing: false, state: 'error' }), 'error');
  assert.equal(orbState({ micOn: false, playing: false, state: 'replying' }), 'thinking');
  assert.equal(orbState({ micOn: true, playing: false, state: 'connecting' }), 'thinking');
  assert.equal(orbState({ micOn: true, playing: false, state: 'ready' }), 'listening');
  assert.equal(orbState({ micOn: false, playing: false, state: 'idle' }), 'idle');
});
