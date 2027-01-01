/**
 * C/C++ execution proxy. Student source is forwarded to an external Piston-compatible runner
 * (containerised gcc/g++ with its own CPU/memory/time limits); nothing is compiled or run here.
 */
import { config } from '../config.js';
import { HttpError, serviceUnavailable } from '../http.js';

const LANGUAGES = { c: { language: 'c', file: 'main.c' }, cpp: { language: 'c++', file: 'main.cpp' } };
const MAX_OUTPUT = 64 * 1024;
const KEEPER_RE = /Sandbox keeper/i;
const OUTPUT_LIMIT_MESSAGE = 'Your program printed too much output and was stopped. Check for an endless loop.';
// Hide container internals (/piston/..., /usr/bin/ld, /tmp/cc*.o, /tmp/<id>/ work dirs); keep the file name and message.
const PATH_RE = /(?:\/piston|\/usr\/(?:local\/)?(?:bin|lib(?:64|exec)?)|\/lib(?:64)?|\/tmp|\/opt|\/nix)(?:\/[^\s:'"()]*)*/g;
export const scrubPaths = (s) => s.replace(PATH_RE, (m) => (m.endsWith('/') ? '' : m.split('/').pop()));

// Piston's gcc build script renames main.c to main.c.c and still tries to chmod the binary after a failed compile.
export const tidyStderr = (s) => scrubPaths(s).replace(/\.(c|cpp)\.\1\b/g, '.$1').replace(/^chmod: cannot access 'a\.out'.*(\r?\n|$)/gm, '');

export const isCodeRunnerAvailable = () => Boolean(config.practice.executorUrl);

export async function isCodeRunnerReachable(executorUrl = config.practice.executorUrl) {
  if (!executorUrl) return false;
  try {
    return (await fetch(`${executorUrl}/api/v2/runtimes`, { signal: AbortSignal.timeout(3000) })).ok;
  } catch {
    return false;
  }
}

/** @returns {Promise<{stdout,stderr,exitCode,timedOut,compileError,durationMs}>} */
export async function runCode({ language, source, stdin = '' }, { executorUrl = config.practice.executorUrl } = {}) {
  if (!executorUrl) throw serviceUnavailable('The code runner is not configured on this server');
  const lang = LANGUAGES[language];
  const { runTimeoutMs, compileTimeoutMs } = config.practice;
  const started = Date.now();

  let res;
  try {
    res = await fetch(`${executorUrl}/api/v2/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: lang.language,
        version: '*',
        files: [{ name: lang.file, content: source }],
        stdin,
        run_timeout: runTimeoutMs,
        compile_timeout: compileTimeoutMs,
      }),
      signal: AbortSignal.timeout(runTimeoutMs + compileTimeoutMs + 5000),
    });
  } catch {
    throw serviceUnavailable('The code runner is unreachable');
  }
  if (!res.ok) throw new HttpError(502, `The code runner rejected the request (${res.status})`);
  const data = await res.json();

  const compileError = Boolean(data.compile && data.compile.code !== 0);
  const stage = compileError ? data.compile : data.run ?? {};
  // Piston aborts a run that exceeds its output cap: "Sandbox keeper ... signal 6" (SIGABRT), which is not a timeout.
  const outputLimitExceeded = !compileError && (KEEPER_RE.test(stage.stderr ?? '') || (stage.signal === 'SIGABRT' && (stage.stdout ?? '').length >= MAX_OUTPUT));
  return {
    stdout: clip(stage.stdout ?? ''),
    stderr: outputLimitExceeded ? OUTPUT_LIMIT_MESSAGE : clip(tidyStderr(stage.stderr ?? '')),
    exitCode: stage.code ?? null,
    signal: stage.signal ?? null,
    timedOut: !outputLimitExceeded && (stage.signal === 'SIGKILL' || stage.status === 'TO'),
    outputLimitExceeded,
    compileError,
    durationMs: Date.now() - started,
  };
}

const clip = (s) => (s.length > MAX_OUTPUT ? `${s.slice(0, MAX_OUTPUT)}\n[output truncated]` : s);
