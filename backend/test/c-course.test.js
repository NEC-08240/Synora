import { test } from 'node:test';
import assert from 'node:assert/strict';
import { C_COURSE, renderLessonBody } from '../content/c-course.js';

const lessons = C_COURSE.flatMap((t) => t.lessons);

test('C course has 8-10 topics with 2-3 lessons each', () => {
  assert.ok(C_COURSE.length >= 8 && C_COURSE.length <= 10);
  for (const t of C_COURSE) assert.ok(t.lessons.length >= 2 && t.lessons.length <= 3, t.topic);
});

test('every lesson has objectives, theory, 1-2 examples with expected output, and a practice task', () => {
  for (const l of lessons) {
    assert.ok(l.objectives.length > 0 && l.theory.length > 0, l.title);
    assert.ok(l.examples.length >= 1 && l.examples.length <= 2, l.title);
    for (const ex of l.examples) assert.ok(ex.code.includes('main') && ex.expected.length > 0, `${l.title}/${ex.title}`);
    assert.ok(l.practice.task && l.practice.starter.includes('main'), l.title);
  }
});

test('titles fit the schema (NVARCHAR(150)) and are unique', () => {
  const titles = lessons.map((l) => l.title);
  assert.equal(new Set(titles).size, titles.length);
  for (const t of [...titles, ...C_COURSE.map((c) => c.topic)]) assert.ok(t.length <= 150);
});

test('renderLessonBody includes every section', () => {
  const body = renderLessonBody(lessons[0]);
  for (const h of ['## Objectives', '## Theory', '## Worked examples', 'Expected output:', '## Practice']) assert.ok(body.includes(h), h);
});
