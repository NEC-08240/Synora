/**
 * Runs every C course example against a Piston-compatible runner and compares stdout with `expected`.
 * Usage: EXECUTOR_URL=http://localhost:2000 node scripts/verify-c-examples.js [cpp]  (default: the C course)
 * Exits 1 on any mismatch. Nothing is verified until this has passed.
 */
import process from 'node:process';
import { pathToFileURL } from 'node:url';
import { C_COURSE } from '../content/c-course.js';
import { CPP_COURSE } from '../content/cpp-course.js';
import { runCode } from '../src/practice/code.js';

const norm = (s) => s.replace(/\r\n/g, '\n').replace(/\s+$/, '');

export async function verifyAll(executorUrl, language = 'c') {
  const course = language === 'cpp' ? CPP_COURSE : C_COURSE;
  const results = [];
  for (const topic of course) {
    for (const lesson of topic.lessons) {
      for (const ex of lesson.examples) {
        const run = await runCode({ language, source: ex.code, stdin: ex.stdin ?? '' }, { executorUrl });
        const ok = !run.compileError && run.exitCode === 0 && norm(run.stdout) === norm(ex.expected);
        results.push({ lesson: lesson.title, example: ex.title, ok, actual: run.stdout, stderr: run.stderr });
      }
    }
  }
  return results;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const url = (process.env.EXECUTOR_URL ?? '').replace(/\/$/, '');
  if (!url) { console.error('Set EXECUTOR_URL to a Piston runner'); process.exit(2); }
  const results = await verifyAll(url, process.argv[2] === 'cpp' ? 'cpp' : 'c');
  for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.lesson} / ${r.example}${r.ok ? '' : `\n  got: ${JSON.stringify(r.actual)} ${r.stderr}`}`);
  const bad = results.filter((r) => !r.ok).length;
  console.log(`${results.length - bad}/${results.length} verified`);
  process.exit(bad ? 1 : 0);
}
