import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadDraft, saveDraft, recordTabSwitch } from '../src/activityHooks.js';

test('draft and tab-switch calls hit the activity endpoints; a blank draft is not sent', async () => {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push([init.method, url, init.body && JSON.parse(init.body)]);
    return { ok: true, status: 200, text: async () => JSON.stringify({ content: 'x' }) };
  };
  assert.equal(await loadDraft(3), 'x');
  await saveDraft(3, '  ');
  await saveDraft(3, 'code');
  await recordTabSwitch(3, 10_000);
  await recordTabSwitch(3, 14_999);
  assert.deepEqual(calls, [
    ['GET', '/api/v1/activities/3/draft', undefined],
    ['PUT', '/api/v1/activities/3/draft', { content: 'code' }],
    ['POST', '/api/v1/activities/3/events', { eventType: 'TabSwitch' }],
  ]);
});
