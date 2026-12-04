import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import Shell, { btn, card, input } from '../components/Shell.jsx';
import { useAuth } from '../auth.jsx';
import { STATUS_FILTERS, loadQueue, loadSubmission, loadSubmissions, saveGrade, validateGrade } from '../grading.js';

const when = (t) => (t ? new Date(t).toLocaleString() : '-');

/** Loads a list with loading/error state; `load` identity changes re-fetch. */
function useLoad(load, key) {
  const [state, setState] = useState({ data: null, error: '' });
  useEffect(() => {
    let ignore = false;
    setState({ data: null, error: '' });
    load().then((data) => { if (!ignore) setState({ data, error: '' }); }).catch((e) => { if (!ignore) setState({ data: null, error: e.message }); });
    return () => { ignore = true; };
  }, [key]); // eslint-disable-line -- load is rebuilt each render; key is the real dependency
  return state;
}

function SubmissionTable({ rows, showActivity }) {
  return (
    <section aria-labelledby="h-sub" className={`${card} overflow-x-auto`}>
      <h2 id="h-sub" className="sr-only">Submissions</h2>
      <table className="w-full text-left text-sm">
        <thead className="text-muted">
          <tr>
            <th scope="col" className="py-2 pr-4">Student</th>
            {showActivity && <th scope="col" className="py-2 pr-4">Activity</th>}
            <th scope="col" className="py-2 pr-4">Attempt</th>
            <th scope="col" className="py-2 pr-4">Status</th>
            <th scope="col" className="py-2 pr-4">Score</th>
            <th scope="col" className="py-2 pr-4">Submitted</th>
            <th scope="col" className="py-2">Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.submissionId} className="border-t border-border">
              <th scope="row" className="py-3 pr-4 font-medium">{r.studentName ?? `Student ${r.studentId}`}</th>
              {showActivity && <td className="py-3 pr-4">{r.activityTitle}</td>}
              <td className="py-3 pr-4">{r.attemptNo}</td>
              <td className="py-3 pr-4">{r.status}</td>
              <td className="py-3 pr-4">{r.score ?? '-'}{r.maxScore != null ? ` / ${r.maxScore}` : ''}</td>
              <td className="py-3 pr-4">{when(r.submittedAt)}</td>
              <td className="py-3"><Link to={`/manage/submissions/${r.submissionId}`} state={{ row: r }} aria-label={`Open submission ${r.submissionId} by ${r.studentName ?? r.studentId}`} className="text-primary hover:underline">Open</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function ListStates({ data, error, empty, loadingText }) {
  if (error) return <p role="alert" className="alert">{error}</p>;
  if (!data) return <p role="status" className="text-muted">{loadingText}</p>;
  if (data.length === 0) return <p role="status" className="text-muted">{empty}</p>;
  return null;
}

/** Queue of ungraded submissions (faculty: assigned only; admin: all, read-only). */
export function GradingQueue() {
  const { data, error } = useLoad(loadQueue, 'queue');
  return (
    <Shell title="Grading queue">
      <h1 className="text-2xl font-semibold">Grading queue</h1>
      <p className="mb-4 text-muted">Submissions waiting for a manual grade, oldest first.</p>
      <p className="mb-4"><Link to="/manage" className="text-sm text-primary hover:underline">Back to manage</Link></p>
      <ListStates data={data} error={error} empty="Nothing to grade right now." loadingText="Loading the grading queue…" />
      {data?.length > 0 && <SubmissionTable rows={data} showActivity />}
    </Shell>
  );
}

/** Submissions of one activity with a status filter. */
export function ActivitySubmissions() {
  const { activityId } = useParams();
  const [filter, setFilter] = useState('pending');
  const { data, error } = useLoad(() => loadSubmissions(activityId, filter), `${activityId}/${filter}`);
  return (
    <Shell title="Submissions">
      <h1 className="text-2xl font-semibold">Submissions</h1>
      <p className="mb-4"><Link to="/manage/grading" className="text-sm text-primary hover:underline">Back to the grading queue</Link></p>
      <div className="mb-4 max-w-xs">
        <label htmlFor="status-filter" className="mb-1 block text-sm font-medium">Status</label>
        <select id="status-filter" className={input} value={filter} onChange={(e) => setFilter(e.target.value)}>
          {Object.entries(STATUS_FILTERS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>
      <ListStates data={data} error={error} empty="No submissions match this filter." loadingText="Loading submissions…" />
      {data?.length > 0 && <SubmissionTable rows={data} />}
    </Shell>
  );
}

/** Grade view. Admin sees it read-only (the API returns 403 on grade). */
export function GradeSubmission() {
  const { submissionId } = useParams();
  const passed = useLocation().state?.row;
  const { data: fetched, error } = useLoad(() => (passed ? Promise.resolve(passed) : loadSubmission(submissionId)), `${submissionId}/${passed ? 'p' : 'f'}`);
  return (
    <Shell title="Grade">
      <h1 className="text-2xl font-semibold">Submission {submissionId}</h1>
      <p className="mb-4"><Link to="/manage/grading" className="text-sm text-primary hover:underline">Back to the grading queue</Link></p>
      {error && <p role="alert" className="alert">{error}</p>}
      {!fetched && !error && <p role="status" className="text-muted">Loading submission…</p>}
      {fetched && <GradeForm key={fetched.submissionId} row={fetched} />}
    </Shell>
  );
}

function GradeForm({ row }) {
  const { user } = useAuth();
  const readOnly = user?.role === 'Administrator';
  const [score, setScore] = useState(row.score ?? '');
  const [feedback, setFeedback] = useState(row.feedback ?? '');
  const [status, setStatus] = useState({ kind: '', text: '' });
  const [saving, setSaving] = useState(false);
  const scoreRef = useRef(null);

  const submit = async (e) => {
    e.preventDefault();
    const problem = validateGrade(score, row.maxScore, feedback);
    if (problem) { setStatus({ kind: 'error', text: problem }); scoreRef.current?.focus(); return; }
    setSaving(true);
    setStatus({ kind: '', text: '' });
    try {
      await saveGrade(row.submissionId, Number(score), feedback);
      setStatus({ kind: 'saved', text: 'Grade saved.' });
    } catch (err) {
      setStatus({ kind: 'error', text: err.message });
    } finally { setSaving(false); }
  };

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section aria-labelledby="h-content" className={card}>
        <h2 id="h-content" className="mb-1 font-semibold">{row.activityTitle ?? 'Submitted work'}</h2>
        <p className="mb-3 text-sm text-muted">{row.studentName ?? `Student ${row.studentId}`} · attempt {row.attemptNo} · {row.status} · {when(row.submittedAt)}</p>
        <pre tabIndex={0} aria-label="Submitted content" className="max-h-96 overflow-auto whitespace-pre-wrap rounded-md bg-code-bg p-3 text-sm text-code-text">{row.submittedContent || 'No content submitted.'}</pre>
      </section>
      <section aria-labelledby="h-grade" className={card}>
        <h2 id="h-grade" className="mb-3 font-semibold">Grade</h2>
        {readOnly && <p className="alert alert-warning mb-3">Administrators can review submissions but only faculty can grade them.</p>}
        <form onSubmit={submit} noValidate>
          <label htmlFor="score" className="mb-1 block text-sm font-medium">Score{row.maxScore != null ? ` (0 to ${row.maxScore})` : ''}</label>
          <input id="score" ref={scoreRef} type="number" step="any" min="0" max={row.maxScore ?? undefined} className={`${input} mb-3`} value={score} onChange={(e) => setScore(e.target.value)} readOnly={readOnly} aria-invalid={status.kind === 'error'} aria-describedby="grade-status" />
          <label htmlFor="feedback" className="mb-1 block text-sm font-medium">Feedback</label>
          <textarea id="feedback" rows={5} className={`${input} mb-3`} value={feedback} onChange={(e) => setFeedback(e.target.value)} readOnly={readOnly} />
          <p id="grade-status" role="status" aria-live="polite" className={status.kind === 'error' ? 'alert' : status.kind === 'saved' ? 'alert alert-success' : 'sr-only'}>{status.text}</p>
          {!readOnly && <button type="submit" className={`${btn} mt-3`} disabled={saving}>{saving ? 'Saving…' : 'Save grade'}</button>}
        </form>
      </section>
    </div>
  );
}
