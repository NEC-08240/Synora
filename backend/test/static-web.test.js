import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';

test('serves the built frontend beside the API without swallowing API 404s', async (t) => {
  const webRoot = mkdtempSync(join(tmpdir(), 'synora-web-'));
  mkdirSync(join(webRoot, 'assets'));
  writeFileSync(join(webRoot, 'index.html'), '<title>Synora</title>');
  writeFileSync(join(webRoot, 'assets', 'app.js'), 'ok');
  const server = createApp({ webRoot }).listen(0);
  t.after(() => {
    server.close();
    rmSync(webRoot, { recursive: true, force: true });
  });
  const get = async (path) => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}${path}`);
    return { status: res.status, body: await res.text() };
  };

  for (const path of ['/', '/learn/topics/1']) {
    assert.match((await get(path)).body, /Synora/, path);
  }
  assert.equal((await get('/assets/app.js')).body, 'ok');
  assert.equal((await get('/api/v1/health')).status, 200);
  for (const path of ['/assets/missing.js', '/api', '/api/nope']) {
    assert.equal((await get(path)).status, 404, path);
  }
});
