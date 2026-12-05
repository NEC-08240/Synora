import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CPP_COURSE, renderCppLessonBody } from '../content/cpp-course.js';

const lessons = CPP_COURSE.flatMap((t) => t.lessons);

test('C++ course has 9 topics, 18 lessons and 36 examples', () => {
  assert.equal(CPP_COURSE.length, 9);
  assert.equal(lessons.length, 18);
  assert.equal(lessons.flatMap((l) => l.examples).length, 36);
});

test('every lesson has objectives, theory, 2 examples with expected output, and a practice task', () => {
  for (const l of lessons) {
    assert.ok(l.objectives.length > 0 && l.theory.length > 0, l.title);
    assert.equal(l.examples.length, 2, l.title);
    for (const ex of l.examples) assert.ok(ex.code.includes('main') && ex.expected.length > 0, `${l.title}/${ex.title}`);
    assert.ok(l.practice.task && l.practice.starter.includes('main'), l.title);
  }
});

test('titles fit the schema (NVARCHAR(150)) and are unique', () => {
  const titles = lessons.map((l) => l.title);
  assert.equal(new Set(titles).size, titles.length);
  for (const t of [...titles, ...CPP_COURSE.map((c) => c.topic)]) assert.ok(t.length <= 150);
});

test('renderCppLessonBody includes every section and a cpp fence', () => {
  const body = renderCppLessonBody(lessons[0]);
  for (const h of ['## Objectives', '## Theory', '## Worked examples', 'Expected output:', '## Practice', '```cpp']) assert.ok(body.includes(h), h);
});
