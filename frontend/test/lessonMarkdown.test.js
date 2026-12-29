import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLessonMarkdown, renderLessonMarkdown, youtubeId } from '../src/lessonMarkdown.js';

test('parses headings, paragraphs, bullet lists and fenced code in order', () => {
  const blocks = parseLessonMarkdown('# T\n\n## Theory\n\nFirst line\ncontinued.\n\n- one\n- two\n\n```c\nint x;\n```\n');
  assert.deepEqual(blocks, [
    { type: 'h', level: 1, text: 'T' },
    { type: 'h', level: 2, text: 'Theory' },
    { type: 'p', text: 'First line continued.' },
    { type: 'ul', items: ['one', 'two'] },
    { type: 'code', text: 'int x;' },
  ]);
});

test('an unclosed fence runs to the end of the source', () => {
  assert.deepEqual(parseLessonMarkdown('```\na\nb'), [{ type: 'code', text: 'a\nb' }]);
});

test('drops a leading "# Title" line only when it equals the lesson title', () => {
  const same = renderLessonMarkdown('# Variables\n\n## Theory', { title: 'Variables' });
  assert.equal(same.length, 1);
  assert.equal(same[0].type, 'h2'); // stepped up so the outline goes h1 -> h2
  const different = renderLessonMarkdown('# Other\n\nBody', { title: 'Variables' });
  assert.equal(different[0].type, 'h2');
});

test('splits inline code spans into <code> elements and keeps the rest as text', () => {
  const [para] = renderLessonMarkdown('Use `printf` to print.', { title: 'x' });
  assert.equal(para.type, 'p');
  const [before, code, after] = para.props.children;
  assert.equal(before, 'Use ');
  assert.equal(code.type, 'code');
  assert.equal(code.props.children, 'printf');
  assert.equal(after, ' to print.');
});

test('HTML in content is kept as inert text, never as elements', () => {
  const [para] = renderLessonMarkdown('<img src=x onerror=alert(1)> and <script>bad()</script>', { title: 'x' });
  assert.equal(para.props.children.every((c) => typeof c === 'string'), true);
});

test('only real YouTube addresses become a video', () => {
  for (const u of ['https://youtu.be/dQw4w9WgXcQ', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=4', 'https://youtube.com/shorts/dQw4w9WgXcQ']) assert.equal(youtubeId(u), 'dQw4w9WgXcQ');
  for (const u of ['http://youtu.be/dQw4w9WgXcQ', 'https://youtube.com.evil.test/watch?v=dQw4w9WgXcQ', 'https://youtu.be/short', 'javascript:alert(1)', '']) assert.equal(youtubeId(u), null);
  const blocks = parseLessonMarkdown('https://youtu.be/dQw4w9WgXcQ\n\n![Intro](https://www.youtube.com/watch?v=dQw4w9WgXcQ)\n\nsee https://youtu.be/dQw4w9WgXcQ\n\nhttps://example.com');
  assert.deepEqual(blocks.map((b) => b.type), ['video', 'video', 'p', 'p']);
  assert.equal(blocks[1].title, 'Intro');
});

test('null or missing content renders nothing', () => {
  assert.deepEqual(renderLessonMarkdown(null, { title: 'x' }), []);
});

test('headings never skip a level after the duplicate title h1 is dropped', () => {
  const tags = renderLessonMarkdown('# Pointers\n\n## Basics\n\n### Detail\n\n# Next', { title: 'Pointers' }).map((e) => e.type);
  assert.deepEqual(tags, ['h2', 'h3', 'h2']);
});

test('renders **bold**, *italic* and nested code as elements, never literal markers', () => {
  const [para] = renderLessonMarkdown('A **bold `x`** and *soft* word, 2 * 3 stays.', { title: 'x' });
  const kids = para.props.children;
  assert.equal(kids[1].type, 'strong');
  assert.equal(kids[1].props.children[1].type, 'code');
  assert.equal(kids[3].type, 'em');
  assert.equal(kids[4], ' word, 2 * 3 stays.');
});

test('parses * bullets and numbered lists', () => {
  assert.deepEqual(parseLessonMarkdown('* a\n* b\n\n1. one\n2. two'), [
    { type: 'ul', items: ['a', 'b'] },
    { type: 'ol', items: ['one', 'two'] },
  ]);
});

test('parses pipe tables and images, and leaves unsafe image URLs as text', () => {
  assert.deepEqual(parseLessonMarkdown('| a | b |\n|---|:-:|\n| 1 | 2 |\nafter'), [
    { type: 'table', head: ['a', 'b'], rows: [['1', '2']] },
    { type: 'p', text: 'after' },
  ]);
  assert.deepEqual(parseLessonMarkdown('![Stack](https://example.com/s.png)'), [{ type: 'img', alt: 'Stack', src: 'https://example.com/s.png' }]);
  for (const url of ['javascript:alert(1)', 'data:image/png;base64,AA', '//evil.example/x.png']) {
    assert.equal(parseLessonMarkdown(`![x](${url})`)[0].type, 'p', url);
  }
});
