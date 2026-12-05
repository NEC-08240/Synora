import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resultSummary, activityError, submitQuiz } from '../src/assessment.js';

test('resultSummary shows score and passed/total only', () => {
  assert.equal(resultSummary({ score: 2, passed: 2, total: 3, submittedContent: '[1]' }, 3), 'Your answers were submitted. Score: 2 / 3. Passed: 2 / 3');
  assert.equal(resultSummary({ score: null }, 3), 'Your answers were submitted.');
});

test('activityError is calm for 404 and passes other messages through', () => {
  assert.equal(activityError({ status: 404, message: 'Not found' }), 'This activity is not available.');
  assert.equal(activityError({ status: 500, message: 'boom' }), 'boom');
});

test('submitQuiz POSTs one row per chosen option', async () => {
  let call;
  globalThis.fetch = async (url, init) => { call = { url, init }; return { ok: true, status: 201, text: async () => '{}' }; };
  await submitQuiz(7, { 1: [10], 2: [20] });
  assert.equal(call.url, '/api/v1/activities/7/submissions');
  assert.deepEqual(JSON.parse(call.init.body), { answers: [{ questionId: 1, optionId: 10 }, { questionId: 2, optionId: 20 }] });
});
