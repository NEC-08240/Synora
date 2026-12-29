import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextOrder, saveLesson } from '../src/authoring.js';

test('nextOrder follows the highest existing order', () => {
  assert.equal(nextOrder([]), 1);
  assert.equal(nextOrder([{ orderIndex: 4 }, { orderIndex: 2 }]), 5);
});

test('saveLesson creates under the topic and updates by lesson id', async () => {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push(`${init.method} ${url}`);
    return { ok: true, status: 200, text: async () => '{"lesson":{}}' };
  };
  await saveLesson({ topicId: 3, lessonId: null }, {});
  await saveLesson({ topicId: 3, lessonId: 9 }, {});
  assert.deepEqual(calls, ['POST /api/v1/topics/3/lessons', 'PATCH /api/v1/lessons/9']);
});
