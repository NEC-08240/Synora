import { test } from 'node:test';
import assert from 'node:assert/strict';
import { starterFromBody } from '../src/lessonStarter.js';
import { C_COURSE, renderLessonBody } from '../content/c-course.js';

test('starterFromBody returns the language and code of the rendered starter fence', () => {
  const lesson = C_COURSE[0].lessons[0];
  const starter = starterFromBody(renderLessonBody(lesson));
  assert.equal(starter.language, 'c');
  assert.equal(starter.code, lesson.practice.starter.replace(/\n$/, ''));
});

test('starterFromBody returns null when the body has no starter section', () => {
  assert.equal(starterFromBody('# Title\n\n## Theory\n\n- point'), null);
  assert.equal(starterFromBody(null), null);
});
