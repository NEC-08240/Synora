import { createElement as h } from 'react';

// Tiny Markdown subset for lesson theory: headings (#, ##, ###), paragraphs, "- "/"* " and "1. " lists,
// `inline code`, **bold**, *italic* and ``` fenced blocks. Output is React elements only (no HTML), so content stays inert.

const HEADING = /^(#{1,3})\s+(.*)$/;
const BULLET = /^[-*]\s+(.*)$/;
const ORDERED = /^\d+[.)]\s+(.*)$/;
const INLINE = /(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\s][^*\n]*\*)/;

/** Parse Markdown into plain block descriptors. Pure, so it can be tested without React rendering. */
export function parseLessonMarkdown(source) {
  const lines = String(source ?? '').replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let paragraph = null;
  let items = null;
  let listType = 'ul';
  const endRun = () => {
    if (paragraph) blocks.push({ type: 'p', text: paragraph.join(' ') });
    if (items) blocks.push({ type: listType, items });
    paragraph = null;
    items = null;
  };
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const heading = HEADING.exec(line);
    const bullet = BULLET.exec(line);
    const ordered = ORDERED.exec(line);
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
    } else if (bullet || ordered) {
      const type = bullet ? 'ul' : 'ol';
      if (paragraph || (items && listType !== type)) endRun();
      listType = type;
      items = items ?? [];
      items.push((bullet ?? ordered)[1].trim());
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

/** Inline spans: odd parts of the split are `code`, **bold** or *italic*; bold/italic nest, code does not. */
function renderInline(text, keyPrefix) {
  return text.split(INLINE).map((part, i) => {
    if (i % 2 === 0) return part;
    const key = `${keyPrefix}-${i}`;
    if (part.startsWith('`')) return h('code', { key, className: 'rounded bg-surface px-1 font-mono text-[0.85em]' }, part.slice(1, -1));
    if (part.startsWith('**')) return h('strong', { key, className: 'font-semibold' }, renderInline(part.slice(2, -2), key));
    return h('em', { key }, renderInline(part.slice(1, -1), key));
  });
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
    if (block.type === 'ul' || block.type === 'ol') {
      return h(block.type, { key, className: `mb-3 ${block.type === 'ul' ? 'list-disc' : 'list-decimal'} space-y-1 pl-5` },
        block.items.map((item, j) => h('li', { key: `${key}-${j}` }, renderInline(item, `${key}-${j}`))));
    }
    if (block.type === 'code') {
      return h('pre', { key, tabIndex: 0, // keyboard users can scroll long lines
        className: 'mb-3 overflow-x-auto rounded bg-code-bg p-3 font-mono text-xs text-code-text' },
        h('code', null, block.text));
    }
    return h('p', { key, className: 'mb-3' }, renderInline(block.text, key));
  });
}
