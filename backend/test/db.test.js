import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closePool, connectWithRetry, getPool } from '../src/db.js';

/** Fake mssql pool: connect() fails or succeeds as scripted, and records close() calls. */
function fakePool({ connectError } = {}) {
  const pool = {
    closed: 0,
    connect: async () => {
      if (connectError) throw connectError;
      return pool;
    },
    close: async () => { pool.closed += 1; },
  };
  return pool;
}

test('a failed connect is not cached: the next getPool() retries and recovers', async () => {
  await closePool();
  const failing = fakePool({ connectError: new Error('ECONNREFUSED') });
  await assert.rejects(getPool(() => failing), /ECONNREFUSED/);
  assert.equal(failing.closed, 1, 'half-open pool is closed after a failed connect');

  const healthy = fakePool();
  const recovered = await getPool(() => healthy);
  assert.equal(recovered, healthy);
  assert.equal(await getPool(() => fakePool()), healthy, 'successful pool is cached');
  await closePool();
  assert.equal(healthy.closed, 1);
});

test('closePool does not throw when the pending connect already failed', async () => {
  await closePool();
  await assert.rejects(getPool(() => fakePool({ connectError: new Error('boom') })));
  await assert.doesNotReject(closePool());
});

test('connectWithRetry retries a slow server but not a refused login', async () => {
  let calls = 0;
  const flaky = async () => { if (++calls < 3) throw new Error('timeout'); return 'pool'; };
  assert.equal(await connectWithRetry({ connect: flaky, delayMs: 0 }), 'pool');
  calls = 0;
  const denied = async () => { calls++; throw Object.assign(new Error('Login failed'), { code: 'ELOGIN' }); };
  await assert.rejects(connectWithRetry({ connect: denied, delayMs: 0 }), /Login failed/);
  assert.equal(calls, 1);
});
