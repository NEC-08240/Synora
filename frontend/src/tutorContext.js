// What the tutor gets to see of the student's editor. The relay rejects more than MAX.
const MAX = 4000;
const MAX_ERROR = 1000;

export function editorContext({ language, source, result, error }) {
  if (!source?.trim()) return '';
  const problem = (error || result?.error || result?.compileOutput || result?.stderr || '').slice(0, MAX_ERROR);
  const tail = problem ? `\n\nLast run error:\n${problem}` : '';
  const head = `Language: ${language}\n\n`;
  return head + source.slice(0, MAX - head.length - tail.length) + tail;
}
