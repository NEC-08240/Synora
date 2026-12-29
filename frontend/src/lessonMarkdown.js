import { createElement as h } from 'react';

// Tiny Markdown subset for lesson theory: headings (#, ##, ###), paragraphs, "- "/"* " and "1. " lists,
// `inline code`, **bold**, *italic*, ``` fenced blocks, pipe tables, and an image or YouTube video on its own line. Output is React elements only (no HTML), so content stays inert.

const HEADING = /^(#{1,3})\s+(.*)$/;
const BULLET = /^[-*]\s+(.*)$/;
const ORDERED = /^\d+[.)]\s+(.*)$/;
// Images load only from http(s) or this site; a line with any other URL stays plain text.
const IMAGE = /^!\[([^\]]*)\]\(((?:https?:\/\/|\/(?!\/))[^\s)]+)\)\s*$/i;
const BARE_URL = /^(https:\/\/\S+)\s*$/i;
const YOUTUBE_HOSTS = ['youtube.com', 'www.youtube.com', 'm.youtube.com'];

/** The 11-character video id of a YouTube address, or null. Exact hosts only, so look-alike domains never embed. */
export function youtubeId(address) {
  let url;
  try { url = new URL(address); } catch { return null; }
  if (url.protocol !== 'https:') return null;
  let id = null;
  if (url.hostname === 'youtu.be') id = url.pathname.slice(1);
  else if (YOUTUBE_HOSTS.includes(url.hostname)) id = url.pathname === '/watch' ? url.searchParams.get('v') : /^\/(?:embed|shorts)\/([^/]+)$/.exec(url.pathname)?.[1];
  return /^[\w-]{11}$/.test(id ?? '') ? id : null;
}
/** Privacy-mode YouTube player for an id from youtubeId(). */
export const youtubeFrame = (id, title) => h('iframe', {
  src: `https://www.youtube-nocookie.com/embed/${id}`, title, loading: 'lazy', allowFullScreen: true,
  allow: 'encrypted-media; picture-in-picture', referrerPolicy: 'strict-origin-when-cross-origin', // YouTube refuses to play without an origin
  sandbox: 'allow-scripts allow-same-origin allow-presentation allow-popups', className: 'aspect-video w-full rounded border-0',
});
const TABLE_RULE = /^\|(\s*:?-+:?\s*\|)+\s*$/;
const cells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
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
    } else if (line.startsWith('|') && TABLE_RULE.test(lines[i + 1] ?? '')) {
      endRun();
      const rows = [];
      for (i += 2; lines[i]?.startsWith('|'); i += 1) rows.push(cells(lines[i]));
      i -= 1;
      blocks.push({ type: 'table', head: cells(line), rows });
    } else if (youtubeId((IMAGE.exec(line)?.[2] ?? BARE_URL.exec(line)?.[1]) || '')) {
      endRun();
      const image = IMAGE.exec(line);
      const src = image?.[2] ?? BARE_URL.exec(line)[1];
      blocks.push({ type: 'video', id: youtubeId(src), title: image?.[1] || 'Lesson video', src });
    } else if (IMAGE.test(line)) {
      endRun();
      const [, alt, src] = IMAGE.exec(line);
      blocks.push({ type: 'img', alt, src });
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
    if (block.type === 'video') {
      return h('figure', { key, className: 'mb-3' },
        youtubeFrame(block.id, block.title),
        h('figcaption', { className: 'mt-1 text-xs' }, h('a', { href: block.src, target: '_blank', rel: 'noreferrer', className: 'underline' }, `${block.title} on YouTube`)));
    }
    if (block.type === 'img') {
      return h('img', { key, src: block.src, alt: block.alt, loading: 'lazy', referrerPolicy: 'no-referrer', className: 'mb-3 h-auto max-w-full rounded' });
    }
    if (block.type === 'table') {
      const row = (tag, values, rowKey) => h('tr', { key: rowKey }, block.head.map((_, j) =>
        h(tag, { key: j, className: 'border border-border px-2 py-1 text-left align-top' }, renderInline(values[j] ?? '', `${rowKey}-${j}`))));
      return h('div', { key, tabIndex: 0, className: 'mb-3 overflow-x-auto' }, // keyboard users can scroll wide tables
        h('table', { className: 'border-collapse text-sm' },
          h('thead', null, row('th', block.head, `${key}-h`)),
          h('tbody', null, block.rows.map((values, r) => row('td', values, `${key}-${r}`)))));
    }
    return h('p', { key, className: 'mb-3' }, renderInline(block.text, key));
  });
}
