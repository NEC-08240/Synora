import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadQueue, loadSubmissions, loadSubmission, saveGrade, validateGrade, FEEDBACK_MAX, quizAnswerText } from '../src/grading.js';

const reply = (status, body) => {
  const calls = [];
  globalThis.fetch = async (url, init) => { calls.push({ url, init }); return { ok: status < 400, status, text: async () => JSON.stringify(body) }; };
  return calls;
};

test('loadQueue GETs /grading-queue', async () => {
  const calls = reply(200, [{ submissionId: 1 }]);
  assert.deepEqual(await loadQueue(), [{ submissionId: 1 }]);
  assert.equal(calls[0].url, '/api/v1/grading-queue');
});

test('loadSubmissions maps the UI filter to the status query; all adds none', async () => {
  let calls = reply(200, []);
  await loadSubmissions(4, 'pending');
  assert.equal(calls[0].url, '/api/v1/activities/4/submissions?status=pending');
  calls = reply(200, []);
  await loadSubmissions(4, 'all');
  assert.equal(calls[0].url, '/api/v1/activities/4/submissions');
});

test('loadSubmission GETs one submission', async () => {
  const calls = reply(200, { submissionId: 9 });
  await loadSubmission(9);
  assert.equal(calls[0].url, '/api/v1/submissions/9');
});

test('saveGrade PATCHes score and feedback', async () => {
  const calls = reply(200, { status: 'Graded' });
  await saveGrade(3, 7.5, 'ok');
  assert.equal(calls[0].url, '/api/v1/submissions/3/grade');
  assert.equal(calls[0].init.method, 'PATCH');
  assert.deepEqual(JSON.parse(calls[0].init.body), { score: 7.5, feedback: 'ok' });
});

test('validateGrade enforces a number in 0..maxScore and feedback length', () => {
  assert.equal(validateGrade('5', 10, ''), '');
  assert.match(validateGrade('', 10, ''), /score/i);
  assert.match(validateGrade('abc', 10, ''), /score/i);
  assert.match(validateGrade('-1', 10, ''), /between 0 and 10/);
  assert.match(validateGrade('11', 10, ''), /between 0 and 10/);
  assert.equal(validateGrade('11', null, ''), '');
  assert.match(validateGrade('1', 10, 'x'.repeat(FEEDBACK_MAX + 1)), /feedback/i);
});

test('loadQueue shares one request between concurrent callers, but a later call fetches again', async () => {
  const calls = reply(200, []);
  await Promise.all([loadQueue(), loadQueue()]);
  assert.equal(calls.length, 1);
  await loadQueue();
  assert.equal(calls.length, 2);
});

test('quizAnswerText shows the question and chosen option', () => {
  const qs = [{ questionId: 1, questionText: 'Entry point?', options: [{ optionId: 5, optionText: 'main', isCorrect: true }] }];
  assert.equal(quizAnswerText('{"answers":[{"questionId":1,"optionId":5}]}', qs), '1. Entry point?\n   main (correct)');
  assert.equal(quizAnswerText('int main(){}', qs), 'int main(){}');
});
