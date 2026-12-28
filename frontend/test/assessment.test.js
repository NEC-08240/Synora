import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resultSummary, activityError, submitError, submitQuiz, submitCode, submitAssignment } from '../src/assessment.js';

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

test('submitCode sends source for Coding and sql for SQL', async () => {
  const bodies = [];
  globalThis.fetch = async (url, init) => { bodies.push([url, JSON.parse(init.body)]); return { ok: true, status: 201, text: async () => '{}' }; };
  await submitCode({ activityId: 5, activityType: 'Coding' }, 'int main(){}');
  await submitCode({ activityId: 6, activityType: 'SQL' }, 'SELECT 1');
  assert.deepEqual(bodies, [['/api/v1/activities/5/submissions', { source: 'int main(){}' }], ['/api/v1/activities/6/submissions', { sql: 'SELECT 1' }]]);
});

test('submitAssignment sends content', async () => {
  let call;
  globalThis.fetch = async (url, init) => { call = [url, JSON.parse(init.body)]; return { ok: true, status: 201, text: async () => '{}' }; };
  await submitAssignment(8, 'my answer');
  assert.deepEqual(call, ['/api/v1/activities/8/submissions', { content: 'my answer' }]);
});

test('resultSummary says why a coding submit failed', () => {
  assert.match(resultSummary({ score: 0, passed: 0, total: 2, compileError: true }, 20), /did not compile/);
  assert.match(resultSummary({ score: 0, passed: 0, total: 2, timedOut: true }, 20), /time limit/);
});

test('submitError warns before a resubmit when the save is unconfirmed', () => {
  assert.match(submitError({ status: 500, message: 'Internal server error' }), /check Your attempts/);
  assert.match(submitError({ status: 0, message: 'offline' }), /check Your attempts/);
  assert.equal(submitError({ status: 429, message: 'Grading is busy' }), 'Grading is busy');
});
