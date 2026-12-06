import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendDelta, base64ToFloat32, bytesToBase64, messagesAfterFrame, stopsPlayback, toPcm16, voiceStatus } from '../src/voice.js';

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

test('barge-in: student speech, interruption and errors stop playback; reply frames do not', () => {
  for (const type of ['interrupted', 'input_text', 'error']) assert.equal(stopsPlayback({ type }), true, type);
  for (const type of ['audio', 'text', 'turn_complete', 'ready']) assert.equal(stopsPlayback({ type }), false, type);
});

test('48 kHz and 44.1 kHz mic blocks become 100 ms of 16 kHz PCM16 (under the relay 8 KB frame cap)', () => {
  assert.equal(toPcm16(new Float32Array(4800).fill(0.5), 48000).length, 3200);
  assert.equal(toPcm16(new Float32Array(4410).fill(0.5), 44100).length, 3200);
  const view = new DataView(toPcm16(Float32Array.from([1, 1, 1, -1, -1, -1, 2, 2, 2]), 48000).buffer);
  assert.deepEqual([view.getInt16(0, true), view.getInt16(2, true), view.getInt16(4, true)], [32767, -32768, 32767], 'clipped, little-endian');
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
