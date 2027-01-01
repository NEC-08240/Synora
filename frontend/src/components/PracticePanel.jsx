import { Play, SquareTerminal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { editorContext } from '../tutorContext.js';
import { useDraft } from '../activityHooks.js';
import { api } from '../api.js';
import { btn } from './Shell.jsx';
import { OUTPUT_LIMIT_NOTICE, runErrorMessage } from '../practiceMessages.js';

const STARTERS = {
  c: '#include <stdio.h>\n\nint main(void) {\n    printf("Hello, Synora!\\n");\n    return 0;\n}\n',
  cpp: '#include <iostream>\n\nint main() {\n    std::cout << "Hello, Synora!" << std::endl;\n    return 0;\n}\n',
  sql: 'SELECT 1 AS answer;\n',
};
const LABELS = { c: 'C', cpp: 'C++', sql: 'SQL' };

/** Lesson subject title to editor language. "C++ Programming" and "DBMS/SQL" match before plain C. */
const languageForSubject = (title = '') => (/c\+\+/i.test(title) ? 'cpp' : /sql/i.test(title) ? 'sql' : 'c');

/** Workspace centre pane: editor, run button, output. Execution happens server-side (see practice-execution.md). */
// Lesson practice code has no activity to hold a server draft, so it is kept in this browser, per user and lesson.
const readSaved = (key) => {
  try { return (key && JSON.parse(localStorage.getItem(key))) || {}; } catch { return {}; }
};
const writeSaved = (key, language, code) => {
  if (!key) return;
  try {
    const saved = { ...readSaved(key), [language]: code };
    if (!code) delete saved[language];
    localStorage.setItem(key, JSON.stringify(saved));
  } catch { /* storage blocked or full: the code stays on screen only */ }
};

export default function PracticePanel({ task = null, lesson = null, onContext = null, saveKey = null }) {
  // task (graded activity view): { activity, onSubmit(source, language) }. Starter code seeds the editor; SQL tasks are SQL only.
  // lesson (workspace view): { subjectTitle, starter: { language, code } | null }. Language defaults to the subject; the starter seeds the editor.
  const taskSql = task?.activity.activityType === 'SQL';
  const lessonLanguage = lesson ? (lesson.starter?.language ?? languageForSubject(lesson.subjectTitle)) : null;
  const startLanguage = task ? (taskSql ? 'sql' : (task.activity.language ?? 'c')) : (lessonLanguage ?? 'c');
  const [language, setLanguage] = useState(startLanguage);
  const starter = task ? task.activity.starterCode : lesson?.starter?.code;
  const initial = starter ? { ...STARTERS, [startLanguage]: starter } : STARTERS;
  const [sources, setSources] = useState(() => ({ ...initial, ...readSaved(saveKey) }));
  const [submitting, setSubmitting] = useState(false);
  const [stdin, setStdin] = useState('');
  const [status, setStatus] = useState(null); // { code, sql } runner availability
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // The tutor reads this when a question is sent, so a ref is enough (no re-render per keystroke).
  useEffect(() => {
    onContext?.(editorContext({ language, source: sources[language], result, error }));
  });

  useEffect(() => {
    let ignore = false;
    api('GET', '/execute/status')
      .then((s) => { if (!ignore) setStatus(s); })
      .catch(() => { if (!ignore) setStatus({ code: false, sql: false, unknown: true }); });
    return () => { ignore = true; };
  }, []);

  const draft = useDraft(task?.activity.activityId, (content) => setSources((s) => ({ ...s, [startLanguage]: content })));

  const isSql = language === 'sql';
  // Run stays disabled until the runner status is known, so a click cannot race the status check.
  const available = status ? (isSql ? status.sql : status.code) : false;

  const run = async () => {
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const source = sources[language];
      // Which task or lesson this run belongs to, for the activity record.
      const context = task ? { activityId: task.activity.activityId } : { lessonId: lesson.lessonId };
      setResult(isSql
        ? await api('POST', '/execute/sql', { sql: source, setupScript: task ? task.activity.sqlSpec?.setupScript : lesson.starter?.setup, ...context })
        : await api('POST', '/execute/code', { language, source, stdin, ...context }));
    } catch (e) {
      setError(runErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    setSubmitting(true);
    try { await task.onSubmit(sources[language], language); } finally { setSubmitting(false); }
  };

  return (
    <section className="flex h-full min-h-0 flex-col" aria-label="Practice workspace">
      <div className="flex items-center gap-2 border-b border-code-line bg-code-bg-2 px-3 py-2">
        <label className="flex items-center gap-1.5 text-xs text-code-muted" htmlFor="practice-language"><SquareTerminal aria-hidden="true" className="size-4" />Language</label>
        <select
          id="practice-language"
          value={language}
          disabled={busy}
          onChange={(e) => { setLanguage(e.target.value); setResult(null); setError(''); }}
          className="rounded-md border border-code-muted/50 bg-code-bg px-2 py-1 text-sm text-code-text"
        >
          {Object.keys(LABELS).filter((k) => !task || k === startLanguage).map((k) => <option key={k} value={k}>{LABELS[k]}</option>)}
        </select>
        <span role="status" className="ml-auto text-xs text-code-muted">{draft.note}</span>
        {saveKey && sources[language] !== initial[language] && (
          <button
            onClick={() => {
              if (!window.confirm('Replace your code with the starting code?')) return;
              setSources({ ...sources, [language]: initial[language] });
              writeSaved(saveKey, language, '');
            }}
            className="h-8 rounded-md border border-code-muted/50 px-3 text-sm text-code-text hover:bg-code-bg"
          >
            Reset code
          </button>
        )}
        <button onClick={run} disabled={busy || !available} className="inline-flex h-8 items-center gap-1.5 rounded-md bg-code-accent px-3 text-sm font-semibold text-[#062B27] hover:brightness-110 disabled:opacity-50">
          <Play aria-hidden="true" className="size-3.5" />{busy ? 'Running…' : 'Run'}
        </button>
        {task?.onSubmit && <button onClick={submit} disabled={submitting} className={`${btn} h-8`}>{submitting ? 'Submitting…' : 'Submit'}</button>}
      </div>
      {taskSql && task.activity.sqlSpec?.setupScript && (
        <details open className="border-b border-code-muted/30 bg-code-bg-2 px-3 py-2 text-xs text-code-text">
          <summary className="cursor-pointer text-code-muted">Tables for this task</summary>
          <pre tabIndex={0} className="mt-1 max-h-32 overflow-auto whitespace-pre-wrap font-mono">{task.activity.sqlSpec.setupScript}</pre>
        </details>
      )}
      {status && !available && (
        <p role="status" className="border-b border-border px-3 py-2 text-xs text-warning">
          {status.unknown ? 'Could not check the code runner. Reload the page to try again.' : `The ${LABELS[language]} runner is not configured on this server.`}
        </p>
      )}
      <textarea
        aria-label={`${LABELS[language]} editor`}
        spellCheck={false}
        value={sources[language]}
        onChange={(e) => { setSources({ ...sources, [language]: e.target.value }); draft.edit(e.target.value); writeSaved(saveKey, language, e.target.value); }}
        className="min-h-0 flex-1 resize-none bg-code-bg p-4 font-mono text-sm leading-6 text-code-text outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-code-accent"
      />
      {!isSql && (
        <input
          aria-label="Program input (stdin)"
          placeholder="Program input (stdin)"
          value={stdin}
          onChange={(e) => setStdin(e.target.value)}
          className="border-t border-code-muted/30 bg-code-bg px-3 py-2 font-mono text-xs text-code-text outline-none"
        />
      )}
      <div className="h-2/5 overflow-auto border-t border-code-muted/30 bg-code-bg p-3 font-mono text-xs text-code-text" aria-live="polite">
        {error && <p role="alert" className="alert">{error}</p>}
        {!error && !result && <p className="text-code-muted">Press Run to {isSql ? 'run the query' : 'compile and run the code'} above. Output appears here.</p>}
        {result && (isSql ? <SqlResult r={result} /> : <CodeResult r={result} />)}
      </div>
    </section>
  );
}

function CodeResult({ r }) {
  return (
    <>
      {r.compileError && <p className="mb-1 text-code-error">Compilation failed</p>}
      {r.timedOut && <p className="mb-1 text-code-error">Time limit exceeded</p>}
      {r.outputLimitExceeded && <p className="mb-1 text-code-error">{OUTPUT_LIMIT_NOTICE}</p>}
      {r.stdout && <pre className="whitespace-pre-wrap">{r.stdout}</pre>}
      {r.stderr && <pre className="whitespace-pre-wrap text-code-error">{r.stderr}</pre>}
      <p className="mt-2 text-code-muted">exit {r.exitCode ?? '–'} · {r.durationMs} ms</p>
    </>
  );
}

function SqlResult({ r }) {
  if (r.error) return <pre className="whitespace-pre-wrap text-code-error">{r.error}</pre>;
  if (r.columns.length === 0) return <p className="text-code-success">Statement executed. {r.rowCount} row(s) affected.</p>;
  return (
    <>
      <table className="border-collapse">
        <thead>
          <tr>{r.columns.map((c) => <th key={c} className="border border-code-muted/40 px-2 py-1 text-left text-code-accent!">{c}</th>)}</tr>
        </thead>
        <tbody>
          {r.rows.map((row, i) => (
            // Result rows have no identity and never reorder, so the index is a safe key.
            <tr key={i}>{r.columns.map((c) => <td key={c} className="border border-code-muted/40 px-2 py-1">{String(row[c] ?? 'NULL')}</td>)}</tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-code-muted">{r.rowCount} row(s){r.truncated ? ' (truncated)' : ''}</p>
    </>
  );
}
