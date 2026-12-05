import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ApiError } from '../src/api.js';
import { runErrorMessage, RUNS_BUSY_NOTICE, OUTPUT_LIMIT_NOTICE } from '../src/practiceMessages.js';

test('HTTP 429 maps to the wait-for-runs message, whatever the server text says', () => {
  assert.equal(runErrorMessage(new ApiError(429, { error: 'You already have runs in progress.' })), RUNS_BUSY_NOTICE);
});

test('other errors keep their own message', () => {
  assert.equal(runErrorMessage(new ApiError(503, { error: 'The code runner is unreachable' })), 'The code runner is unreachable');
});

test('output-limit notice names the endless loop', () => {
  assert.match(OUTPUT_LIMIT_NOTICE, /Output limit reached; check for an endless loop/);
});
