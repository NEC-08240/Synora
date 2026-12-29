import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api, ApiError, safeUrl, setUnauthorizedHandler } from '../src/api.js';

const respond = (status, body) => { globalThis.fetch = async (url, init) => ({ ok: status < 400, status, text: async () => body, url, init }); };

test('api sends JSON to /api/v1 and parses the reply', async () => {
  let seen;
  globalThis.fetch = async (url, init) => { seen = { url, init }; return { ok: true, status: 200, text: async () => '{"a":1}' }; };
  assert.deepEqual(await api('POST', '/auth/login', { email: 'x' }), { a: 1 });
  assert.equal(seen.url, '/api/v1/auth/login');
  assert.equal(seen.init.body, '{"email":"x"}');
  assert.equal(seen.init.credentials, 'same-origin');
});

test('api throws ApiError with the server message, and tolerates empty bodies', async () => {
  respond(401, '{"error":"Invalid credentials"}');
  await assert.rejects(api('GET', '/auth/me'), (e) => e instanceof ApiError && e.status === 401 && e.message === 'Invalid credentials');
  respond(204, '');
  assert.equal(await api('POST', '/auth/logout'), null);
});

test('safeUrl only passes http(s) links', () => {
  assert.equal(safeUrl('https://example.com/a'), 'https://example.com/a');
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', '//evil', '', null]) assert.equal(safeUrl(bad), undefined);
});

test('a 401 from a normal endpoint invokes the registered unauthorized handler', async () => {
  let calls = 0;
  setUnauthorizedHandler(() => { calls += 1; });
  respond(401, '{"error":"Sign in again"}');
  await assert.rejects(api('GET', '/subjects'), ApiError);
  assert.equal(calls, 1);
  setUnauthorizedHandler(null);
});

test('a 401 from login or the startup session check does not invoke the unauthorized handler', async () => {
  let calls = 0;
  setUnauthorizedHandler(() => { calls += 1; });
  respond(401, '{"error":"Invalid credentials"}');
  await assert.rejects(api('POST', '/auth/login', { email: 'x' }), ApiError);
  await assert.rejects(api('GET', '/auth/me'), ApiError);
  assert.equal(calls, 0);
  setUnauthorizedHandler(null);
});

test('non-401 errors do not invoke the unauthorized handler', async () => {
  let calls = 0;
  setUnauthorizedHandler(() => { calls += 1; });
  respond(429, '{"error":"Too many"}');
  await assert.rejects(api('POST', '/auth/login', {}), (e) => e.status === 429);
  respond(500, '{"error":"boom"}');
  await assert.rejects(api('GET', '/subjects'), (e) => e.status === 500);
  assert.equal(calls, 0);
  setUnauthorizedHandler(null);
});

test('a non-JSON error response still produces an ApiError', async () => {
  globalThis.fetch = async () => ({ ok: false, status: 502, text: async () => '<html>Bad Gateway</html>' });
  await assert.rejects(api('GET', '/subjects'), (e) => e instanceof ApiError && e.status === 502);
});

import { stateAfterErrorFrame, boundaryState, SESSION_EXPIRED_MESSAGE } from '../src/uiState.js';

test('tutor: an error frame while replying returns the chat to ready, other states are kept', () => {
  assert.equal(stateAfterErrorFrame('replying'), 'ready');
  assert.equal(stateAfterErrorFrame('connecting'), 'error');
  for (const s of ['ready', 'closed', 'error']) assert.equal(stateAfterErrorFrame(s), s);
});

test('error boundary state can recover (reset) after a crash; expiry message is non-empty', () => {
  assert.equal(boundaryState.crashed.failed, true);
  assert.equal(boundaryState.ok.failed, false);
  assert.match(SESSION_EXPIRED_MESSAGE, /session has expired/i);
});

import { loadActivities } from '../src/assessment.js';

test('loadActivities calls the topic activities endpoint and unwraps the list', async () => {
  let url;
  globalThis.fetch = async (u) => { url = u; return { ok: true, status: 200, text: async () => '{"activities":[{"activityId":1,"title":"Pointers quiz"}]}' }; };
  assert.deepEqual(await loadActivities(7), [{ activityId: 1, title: 'Pointers quiz' }]);
  assert.equal(url, '/api/v1/topics/7/activities');
});

test('loadActivities rejects with the server message on an error', async () => {
  respond(404, '{"error":"Topic not found"}');
  await assert.rejects(loadActivities(9), (e) => e.status === 404 && e.message === 'Topic not found');
});

import { toAnswers, submitQuiz } from '../src/assessment.js';

test('toAnswers flattens selections to {questionId, optionId} rows with numeric ids', () => {
  assert.deepEqual(toAnswers({ 5: [11], 6: [20, 21] }), [
    { questionId: 5, optionId: 11 }, { questionId: 6, optionId: 20 }, { questionId: 6, optionId: 21 },
  ]);
});

test('submitQuiz POSTs selected option ids to /activities/:id/submissions', async () => {
  let call;
  globalThis.fetch = async (u, init) => { call = { u, init }; return { ok: true, status: 201, text: async () => '{"score":1}' }; };
  await submitQuiz(4, { 5: [11] });
  assert.equal(call.u, '/api/v1/activities/4/submissions');
  assert.equal(call.init.method, 'POST');
  assert.deepEqual(JSON.parse(call.init.body), { answers: [{ questionId: 5, optionId: 11 }] });
});

test('a network failure becomes a plain-language ApiError', async () => {
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  await assert.rejects(api('GET', '/subjects'), (e) => e instanceof ApiError && e.status === 0 && /check your internet/i.test(e.message));
});

test('page loads carry a time limit and explain a timeout; writes do not', async () => {
  const seen = [];
  globalThis.fetch = async (url, init) => {
    seen.push(Boolean(init.signal));
    if (init.method === 'GET') throw new DOMException('slow', 'TimeoutError');
    return new Response('{}', { status: 200 });
  };
  await assert.rejects(api('GET', '/subjects'), /taking too long/);
  await api('POST', '/execute/sql', { sql: 'SELECT 1' });
  assert.deepEqual(seen, [true, false]);
});
