import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  canPublish, canArchive, validateActivity, toActivityBody, validateQuestions, toQuestionsBody, emptyQuestion,
  validateTestCases, toTestCasesBody, parseExpectedResult, validateSqlSpec, expectedResultText, errorText,
  setStatus, saveQuestions, saveTestCases, saveSqlSpec, createActivity, updateActivity,
} from '../src/authoring.js';

const reply = (status, body) => {
  const calls = [];
  globalThis.fetch = async (url, init) => { calls.push({ url, init }); return { ok: status < 400, status, text: async () => JSON.stringify(body) }; };
  return calls;
};
const q = (over = {}) => ({ questionText: 'Q', explanation: '', points: '2', options: [{ optionText: 'a', isCorrect: true }, { optionText: 'b', isCorrect: false }], ...over });

test('Draft publishes, Practice included; archived has no actions; Draft and Published can archive', () => {
  assert.equal(canPublish({ status: 'Draft', activityType: 'Practice' }), true);
  assert.equal(canPublish({ status: 'Draft', activityType: 'Quiz' }), true);
  assert.equal(canPublish({ status: 'Published', activityType: 'Quiz' }), false);
  assert.equal(canArchive({ status: 'Archived' }), false);
  assert.equal(canArchive({ status: 'Published' }), true);
});

test('validateActivity flags missing fields and bad numbers', () => {
  const e = validateActivity({ title: ' ', instructions: '', activityType: 'Coding', maxScore: '0', timeLimitMs: '1.5' });
  assert.deepEqual(Object.keys(e).sort(), ['instructions', 'maxScore', 'timeLimitMs', 'title']);
  assert.deepEqual(validateActivity({ title: 'T', instructions: 'i', activityType: 'Practice', maxScore: '', timeLimitMs: '' }), {});
  assert.deepEqual(validateActivity({ title: 'T', instructions: 'i', activityType: 'Quiz', maxScore: '' }), {}); // quiz score is derived
});

test('toActivityBody: create sends type and isGraded; edit omits them and nulls cleared optionals', () => {
  const f = { title: ' T ', instructions: 'i', activityType: 'Assignment', maxScore: '10', timeLimitMs: '', starterCode: '', hints: '' };
  assert.deepEqual(toActivityBody(f, { creating: true }), { title: 'T', instructions: 'i', activityType: 'Assignment', isGraded: true, maxScore: 10, timeLimitMs: undefined });
  const edit = toActivityBody(f, { creating: false });
  assert.equal(edit.activityType, undefined);
  assert.deepEqual([edit.starterCode, edit.hints, edit.timeLimitMs], [null, null, null]);
  assert.equal(toActivityBody({ ...f, activityType: 'Practice' }, { creating: true }).isGraded, false);
});

test('validateQuestions rejects zero or two correct options', () => {
  assert.equal(validateQuestions([q({ options: [{ optionText: 'a', isCorrect: false }, { optionText: 'b', isCorrect: false }] })]).ok, false);
  assert.match(validateQuestions([q({ options: [{ optionText: 'a', isCorrect: true }, { optionText: 'b', isCorrect: true }] })]).perQuestion[0], /Only one/);
  assert.match(validateQuestions([q({ options: [{ optionText: 'a', isCorrect: false }, { optionText: 'b', isCorrect: false }] })]).perQuestion[0], /exactly one/);
  assert.equal(validateQuestions([q()]).ok, true);
  assert.equal(validateQuestions([]).ok, false);
  assert.equal(validateQuestions([emptyQuestion()]).ok, false);
});

test('toQuestionsBody coerces points and trims text', () => {
  assert.deepEqual(toQuestionsBody([q({ questionText: ' Q ' })])[0].points, 2);
  assert.equal(toQuestionsBody([q({ questionText: ' Q ' })])[0].questionText, 'Q');
});

test('test cases: expected output required; empty input omitted', () => {
  assert.match(validateTestCases([{ inputData: '', expectedOutput: '1' }, { inputData: '', expectedOutput: ' ' }]), /Test case 2/);
  assert.match(validateTestCases([]), /at least one/);
  assert.equal(validateTestCases([{ inputData: '', expectedOutput: '1' }]), '');
  assert.deepEqual(toTestCasesBody([{ inputData: '', expectedOutput: '1' }, { inputData: '2', expectedOutput: '3' }]), [{ expectedOutput: '1' }, { inputData: '2', expectedOutput: '3' }]);
});

test('parseExpectedResult mirrors the server rules', () => {
  assert.ok(parseExpectedResult('{"columns":["a"],"rows":[[1],[null]],"orderMatters":false}').value);
  for (const bad of ['nope', '[]', '{"columns":[],"rows":[],"orderMatters":false}', '{"columns":["a","A"],"rows":[],"orderMatters":false}',
    '{"columns":["a"],"rows":[[1,2]],"orderMatters":false}', '{"columns":["a"],"rows":[[{}]],"orderMatters":false}', '{"columns":["a"],"rows":[]}']) {
    assert.ok(parseExpectedResult(bad).error, bad);
  }
});

test('validateSqlSpec needs a setup script and a valid result; expectedResultText round-trips the stored string', () => {
  assert.ok(validateSqlSpec(' ', '{}').error);
  const ok = validateSqlSpec('CREATE TABLE t(a INT)', '{"columns":["a"],"rows":[],"orderMatters":true}');
  assert.equal(ok.value.expectedResult.orderMatters, true);
  assert.deepEqual(JSON.parse(expectedResultText('{"columns":["a"],"rows":[[1]],"orderMatters":false}')).rows, [[1]]);
});

test('errorText appends server field details', () => {
  assert.equal(errorText({ message: 'Validation failed', details: { title: 'too long' } }), 'Validation failed: too long');
  assert.equal(errorText(new Error('x')), 'x');
});

test('API helpers hit the documented endpoints', async () => {
  let calls = reply(200, { activity: { activityId: 1 } });
  await createActivity(3, { title: 'T' });
  assert.deepEqual([calls[0].init.method, calls[0].url], ['POST', '/api/v1/topics/3/activities']);
  calls = reply(200, { activity: {} }); await updateActivity(4, { title: 'T' });
  assert.deepEqual([calls[0].init.method, calls[0].url], ['PATCH', '/api/v1/activities/4']);
  calls = reply(200, { activity: {} }); await setStatus(4, 'Archived');
  assert.deepEqual([calls[0].url, JSON.parse(calls[0].init.body)], ['/api/v1/activities/4/status', { status: 'Archived' }]);
  calls = reply(200, { questions: [] }); await saveQuestions(4, toQuestionsBody([q()]));
  assert.deepEqual([calls[0].init.method, calls[0].url, JSON.parse(calls[0].init.body)], ['PUT', '/api/v1/activities/4/questions', { questions: toQuestionsBody([q()]) }]);
  calls = reply(200, { testCases: [] }); await saveTestCases(4, [{ expectedOutput: '1' }]);
  assert.deepEqual(JSON.parse(calls[0].init.body), { testCases: [{ expectedOutput: '1' }] });
  calls = reply(200, { sqlSpec: {} }); await saveSqlSpec(4, { setupScript: 's' });
  assert.equal(calls[0].url, '/api/v1/activities/4/sql-spec');
});

test('saveQuestions wraps the array as { questions } (backend reads body.questions)', async () => {
  const calls = reply(200, { questions: [] });
  await saveQuestions(4, toQuestionsBody([q()]));
  const body = JSON.parse(calls[0].init.body);
  assert.equal(Array.isArray(body), false);
  assert.equal(body.questions.length, 1);
  assert.equal(body.questions[0].options.length, 2);
});
