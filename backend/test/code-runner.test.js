import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { runCode, scrubPaths, tidyStderr } from '../src/practice/code.js';

let reply;
let server;
let url;
before(async () => {
  server = http.createServer((req, res) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(reply)); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  url = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());
const run = (r) => { reply = r; return runCode({ language: 'c', source: 'x' }, { executorUrl: url }); };

test('endless output maps to outputLimitExceeded, not timedOut, with no internal stderr', async () => {
  const out = await run({ run: { stdout: 'a'.repeat(70000), stderr: 'Sandbox keeper received fatal signal 6', code: null, signal: 'SIGABRT' } });
  assert.equal(out.outputLimitExceeded, true);
  assert.equal(out.timedOut, false);
  assert.doesNotMatch(out.stderr, /keeper|signal 6/i);
});

test('a real timeout stays timedOut', async () => {
  const out = await run({ run: { stdout: '', stderr: '', code: null, signal: 'SIGKILL' } });
  assert.equal(out.timedOut, true);
  assert.equal(out.outputLimitExceeded, false);
});

test('container paths are stripped from runtime and compile stderr', async () => {
  const run1 = await run({ run: { stdout: '', stderr: '/piston/packages/gcc/10.2.0/run: error', code: 1 } });
  assert.doesNotMatch(run1.stderr, /piston/);
  const cc = await run({ compile: { stdout: '', stderr: "/usr/bin/ld: /tmp/ccAbC.o: undefined reference to `foo'\nmain.c:3: error", code: 1 } });
  assert.equal(cc.compileError, true);
  assert.doesNotMatch(cc.stderr, /\/usr\/bin|\/tmp/);
  assert.match(cc.stderr, /main\.c:3: error/);
});

test('scrubPaths keeps the file name', () => {
  assert.equal(scrubPaths('/tmp/abc/main.c:1: bad'), 'main.c:1: bad');
});

test('tidyStderr drops the doubled extension and the follow-on chmod line', () => {
  assert.equal(tidyStderr("main.c.c:2: error\nchmod: cannot access 'a.out': No such file or directory\n"), 'main.c:2: error\n');
});
