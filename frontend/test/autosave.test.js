import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAutosave } from '../src/activityHooks.js';

const wait = () => new Promise((r) => setTimeout(r, 20));
const setup = () => {
  const saved = [];
  const auto = createAutosave(async (c) => { saved.push(c); return true; }, () => {}, 5);
  return { saved, auto };
};

test('typing before a slow failed load never overwrites the stored draft', async () => {
  const { saved, auto } = setup();
  auto.edit('new text');
  await wait();
  auto.flush({ keepalive: true });
  auto.failed();
  auto.edit('more');
  await wait();
  assert.deepEqual(saved, []);
});

test('typing during the load is saved once the load succeeds', async () => {
  const { saved, auto } = setup();
  auto.edit('typed early');
  await wait();
  auto.loaded();
  assert.deepEqual(saved, ['typed early']);
});
