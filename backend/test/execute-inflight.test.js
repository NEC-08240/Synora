import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

// Stub Piston executor: holds every request open until the test releases it.
let held = [];
let executor;
let baseUrl;
let student;
let faculty;
let MAX_CODE_IN_FLIGHT_PER_USER;
let login;
let startServer;
let stopServer;

before(async () => {
  executor = http.createServer((req, res) => { held.push(res); req.resume(); });
  await new Promise((r) => executor.listen(0, '127.0.0.1', r));
  // config is frozen at import, so point it at the stub through the env before loading the app.
  process.env.EXECUTOR_URL = `http://127.0.0.1:${executor.address().port}`;
  ({ MAX_CODE_IN_FLIGHT_PER_USER } = await import('../src/practice/routes.js'));
  ({ login, startServer, stopServer } = await import('./helpers.js'));
  baseUrl = await startServer();
  student = await login('student');
  faculty = await login('faculty');
});
after(async () => {
  for (const res of held) res.end('{}');
  executor.closeAllConnections();
  await new Promise((r) => executor.close(r));
  await stopServer();
});

const postCode = (cookie) => fetch(`${baseUrl}/api/v1/execute/code`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Cookie: cookie },
  body: JSON.stringify({ language: 'c', source: 'int main(void){return 0;}' }),
});
const waitFor = async (cond) => { for (let i = 0; i < 100 && !cond(); i += 1) await new Promise((r) => setTimeout(r, 20)); assert.ok(cond(), 'condition not reached'); };
const releaseAll = () => { for (const res of held) res.end(JSON.stringify({ run: { stdout: 'ok', stderr: '', code: 0 } })); held = []; };

test('a third concurrent code run for one user gets 429; other users and later runs are unaffected', async () => {
  assert.equal(MAX_CODE_IN_FLIGHT_PER_USER, 2);
  const running = [postCode(student), postCode(student)];
  await waitFor(() => held.length === 2);

  const refused = await postCode(student);
  assert.equal(refused.status, 429);
  assert.match((await refused.json()).error, /Wait for them to finish/);

  const other = postCode(faculty);
  await waitFor(() => held.length === 3);
  releaseAll();
  assert.equal((await other).status, 200, 'faculty has their own cap');
  for (const r of await Promise.all(running)) assert.equal(r.status, 200);

  const again = postCode(student);
  await waitFor(() => held.length === 1);
  releaseAll();
  assert.equal((await again).status, 200, 'slots are freed after the runs finish');
});
