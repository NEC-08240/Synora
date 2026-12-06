import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tutorSendAction } from '../src/uiState.js';

test('idle tutor starts a session when the student sends text', () => {
  assert.equal(tutorSendAction('idle', 'hello'), 'connect');
});

test('ready tutor sends immediately', () => {
  assert.equal(tutorSendAction('ready', 'hello'), 'send');
});

test('empty text, connecting, replying and retry states do nothing on send', () => {
  assert.equal(tutorSendAction('idle', ''), 'none');
  assert.equal(tutorSendAction('ready', ''), 'none');
  for (const state of ['connecting', 'replying', 'closed', 'error']) {
    assert.equal(tutorSendAction(state, 'hello'), 'none', state);
  }
});

test('last lesson is stored per user and only valid ids are read back', async () => {
  const { lastLessonKey, parseLessonId } = await import('../src/uiState.js');
  assert.notEqual(lastLessonKey(1), lastLessonKey(2));
  assert.equal(parseLessonId('12'), 12);
  for (const bad of [null, '', 'abc', '0', '-3', '1.5']) assert.equal(parseLessonId(bad), null);
});
