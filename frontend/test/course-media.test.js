import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { C_COURSE, renderLessonBody } from '../../backend/content/c-course.js';
import { parseLessonMarkdown } from '../src/lessonMarkdown.js';

test('the first C lesson ships a local diagram and an embeddable video', () => {
  const blocks = parseLessonMarkdown(renderLessonBody(C_COURSE[0].lessons[0]));
  const img = blocks.find((b) => b.type === 'img');
  assert.ok(existsSync(new URL(`../public${img.src}`, import.meta.url)));
  assert.equal(blocks.find((b) => b.type === 'video').id, 'KJgsSFOSQv0');
});
