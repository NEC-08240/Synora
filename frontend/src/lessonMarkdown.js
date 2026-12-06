import { createElement as h } from 'react';

// Tiny Markdown subset for lesson theory: headings (#, ##, ###), paragraphs, "- " lists,
// `inline code` and ``` fenced blocks. Output is React elements only (no HTML), so content stays inert.

const HEADING = /^(#{1,3})\s+(.*)$/;
const BULLET = /^-\s+(.*)$/;
const INLINE_CODE = /(`[^`\n]+`)/;

/** Parse Markdown into plain block descriptors. Pure, so it can be tested without React rendering. */
export function parseLessonMarkdown(source) {
  const lines = String(source ?? '').replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let paragraph = null;
  let items = null;
  const endRun = () => {
    if (paragraph) blocks.push({ type: 'p', text: paragraph.join(' ') });
    if (items) blocks.push({ type: 'ul', items });
    paragraph = null;
    items = null;
  };
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const heading = HEADING.exec(line);
    const bullet = BULLET.exec(line);
    if (line.startsWith('```')) {
      endRun();
      const code = [];
      while (i + 1 < lines.length && !lines[i + 1].startsWith('```')) {
        i += 1;
        code.push(lines[i]);
      }
      if (i + 1 < lines.length) i += 1; // consume the closing fence; an unclosed fence runs to the end
      blocks.push({ type: 'code', text: code.join('\n') });
    } else if (heading) {
      endRun();
      blocks.push({ type: 'h', level: heading[1].length, text: heading[2].trim() });
    } else if (bullet) {
      if (paragraph) endRun();
      items = items ?? [];
      items.push(bullet[1].trim());
    } else if (line.trim() === '') {
      endRun();
    } else {
      if (items) endRun();
      paragraph = paragraph ?? [];
      paragraph.push(line.trim());
    }
  }
  endRun();
  return blocks;
}

/** Split text on `code` spans; odd parts of the split are the code spans. */
function renderInline(text, keyPrefix) {
  return text.split(INLINE_CODE).map((part, i) => (i % 2 === 1
    ? h('code', { key: `${keyPrefix}-${i}`, className: 'rounded bg-surface px-1 font-mono text-[0.85em]' }, part.slice(1, -1))
    : part));
}

const HEADING_TAGS = { 1: 'h2', 2: 'h3', 3: 'h4' }; // the page h1 is the lesson title

/** Level for a heading that follows one at prevLevel (0 = none yet): never skips a level (axe heading-order). */
export const clampHeading = (level, prevLevel) => Math.min(level, prevLevel + 1);

/**
 * Render lesson Markdown to React elements. A leading "# " line equal to the lesson title is dropped
 * so the title is not shown twice (the workspace already renders it as the h1).
 */
export function renderLessonMarkdown(source, { title = '' } = {}) {
  let blocks = parseLessonMarkdown(source);
  const [first] = blocks;
  if (first?.type === 'h' && first.level === 1 && first.text === String(title).trim()) blocks = blocks.slice(1);
  let prevLevel = 0;
  return blocks.map((block, i) => {
    const key = `b${i}`;
    if (block.type === 'h') {
      prevLevel = clampHeading(block.level, prevLevel);
      return h(HEADING_TAGS[prevLevel], { key, className: 'mb-2 mt-4 font-semibold' }, renderInline(block.text, key));
    }
    if (block.type === 'ul') {
      return h('ul', { key, className: 'mb-3 list-disc space-y-1 pl-5' },
        block.items.map((item, j) => h('li', { key: `${key}-${j}` }, renderInline(item, `${key}-${j}`))));
    }
    if (block.type === 'code') {
      return h('pre', { key, className: 'mb-3 overflow-x-auto rounded bg-code-bg p-3 font-mono text-xs text-code-text' },
        h('code', null, block.text));
    }
    return h('p', { key, className: 'mb-3' }, renderInline(block.text, key));
  });
}
