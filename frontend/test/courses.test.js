import { test } from 'node:test';
import assert from 'node:assert/strict';
import { badgeFor, loadCourse, trailStops, upcomingTopics } from '../src/courses.js';

const topics = [{ topicId: 1 }, { topicId: 2 }, { topicId: 3 }, { topicId: 4 }];
const progress = [{ topicId: '1', aggregateScorePct: 80 }, { topicId: 3, aggregateScorePct: null }];

test('trailStops marks graded topics done, first ungraded now, rest next', () => {
  assert.deepEqual(trailStops(topics, progress).map((t) => t.stop), ['done', 'now', 'next', 'next']);
  assert.deepEqual(trailStops(null, null), []);
});

test('trailStops keeps a scored topic open while it still has work to submit', () => {
  const stops = trailStops([{ topicId: 1, openActivities: 1 }, { topicId: 2 }], [{ topicId: 1, aggregateScorePct: 0 }]);
  assert.deepEqual(stops.map((t) => t.stop), ['now', 'next']);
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

test('upcomingTopics covers every subject, lists only topics with open work, and stops at n', async () => {
  const topics = {
    1: [{ topicId: 1, openActivities: 0 }, { topicId: 2, openActivities: 2 }],
    2: [{ topicId: 3 }, { topicId: 4, openActivities: 1 }, { topicId: 5, openActivities: 1 }],
  };
  const subjects = [{ subjectId: 1, title: 'C' }, { subjectId: 2, title: 'SQL' }];
  const found = await upcomingTopics(subjects, async (id) => topics[id], 2);
  assert.deepEqual(found.map((t) => [t.topicId, t.subjectTitle]), [[2, 'C'], [4, 'SQL']]);
});

test('upcomingTopics rejects when a request fails, so it is not shown as all caught up', async () => {
  await assert.rejects(upcomingTopics([{ subjectId: 1, title: 'C' }], async () => { throw new Error('down'); }));
});

test('a topic with nothing left to submit is never "now"', () => {
  const stops = trailStops([{ topicId: 1, openActivities: 0 }, { topicId: 2, openActivities: 1 }], []);
  assert.deepEqual(stops.map((t) => t.stop), ['next', 'now']);
});
