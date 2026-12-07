import { test } from 'node:test';
import assert from 'node:assert/strict';
import { badgeFor, loadCourse, pendingAssessments, trailStops } from '../src/courses.js';

const topics = [{ topicId: 1 }, { topicId: 2 }, { topicId: 3 }, { topicId: 4 }];
const progress = [{ topicId: '1', aggregateScorePct: 80 }, { topicId: 3, aggregateScorePct: null }];

test('trailStops marks graded topics done, first ungraded now, rest next', () => {
  assert.deepEqual(trailStops(topics, progress).map((t) => t.stop), ['done', 'now', 'next', 'next']);
  assert.deepEqual(trailStops(null, null), []);
});

test('pendingAssessments lists ungraded topics in order, capped', () => {
  assert.deepEqual(pendingAssessments(topics, progress, 2).map((t) => t.topicId), [2, 3]);
  assert.deepEqual(pendingAssessments(topics, null).map((t) => t.topicId), [1, 2, 3]);
});

test('badgeFor picks C, C++ and SQL', () => {
  assert.equal(badgeFor({ title: 'C++ Programming' }), 'C++');
  assert.equal(badgeFor({ title: 'Databases with SQL' }), 'SQL');
  assert.equal(badgeFor({ title: 'C Programming' }), 'C');
  assert.equal(badgeFor({ title: 'python' }), 'P');
});

test('loadCourse keeps a topic when its lessons fail', async () => {
  globalThis.fetch = async (url) => {
    if (url.endsWith('/subjects/5/topics')) return { ok: true, status: 200, text: async () => JSON.stringify({ topics: [{ topicId: 1 }, { topicId: 2 }] }) };
    if (url.endsWith('/topics/1/lessons')) return { ok: true, status: 200, text: async () => JSON.stringify({ lessons: [{ lessonId: 9 }] }) };
    return { ok: false, status: 500, text: async () => JSON.stringify({ error: 'x' }) };
  };
  const course = await loadCourse(5);
  assert.deepEqual(course.map((t) => [t.lessons.length, t.lessonsFailed]), [[1, false], [0, true]]);
});
