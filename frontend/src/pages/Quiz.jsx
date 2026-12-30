import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Shell, { btn, card, input } from '../components/Shell.jsx';
import PracticePanel from '../components/PracticePanel.jsx';
import { useDraft, useTabSwitch } from '../activityHooks.js';
import { useAuth } from '../auth.jsx';
import { activityError, loadActivity, loadAttempts, resultSummary, submitAssignment, submitError, submitQuiz, submitCode } from '../assessment.js';

const CODE_TYPES = ['Coding', 'SQL'];

/** Faculty-written hint, closed until the student asks for it. */
function Hint({ text }) {
  if (!text?.trim()) return null;
  return (
    <details className="mb-4 text-sm">
      <summary className="cursor-pointer font-medium">Hint</summary>
      <p className="mt-2 whitespace-pre-wrap text-muted-foreground">{text}</p>
    </details>
  );
}

/** SCR-04 quiz take view. Student projection only: no correct-answer or explanation fields are read or shown. */
export default function Quiz() {
  const { activityId } = useParams();
  return <QuizTake key={activityId} activityId={activityId} />;
}

function QuizTake({ activityId }) {
  const [activity, setActivity] = useState(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState({}); // questionId -> optionId[]
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const { user } = useAuth();
  const closed = activity?.status === 'Archived';
  const tracked = user?.role === 'Student' && activity && !closed && activity.activityType !== 'Practice';
  useTabSwitch(tracked ? activity.activityId : null);

  useEffect(() => {
    let ignore = false;
    loadActivity(activityId)
      .then((a) => { if (!ignore) setActivity(a); })
      .catch((e) => { if (!ignore) setError(activityError(e)); });
    return () => { ignore = true; };
  }, [activityId]);

  const questions = activity?.questions ?? [];
  // A question whose options are all single-choice renders radios; there is no multi-answer flag in the contract, so radio is the default.
  const toggle = (qid, oid) => setSelected((s) => ({ ...s, [qid]: [oid] }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try { setResult(await submitQuiz(activityId, selected)); }
    catch (err) { setError(submitError(err)); }
    finally { setBusy(false); }
  };

  return (
    <Shell title="Quiz">
      <p className="mb-4"><Link to={activity ? `/learn/topics/${activity.topicId}/activities` : '/learn'} className="text-sm text-primary hover:underline">Back to assessments</Link></p>
      {error && !CODE_TYPES.includes(activity?.activityType) && <p role="alert" className="alert">{error}</p>}
      {!activity && !error && <p role="status" className="text-muted-foreground">Loading quiz…</p>}
      {tracked && <p className="mb-4 text-xs text-muted-foreground">Leaving this tab is noted for your faculty. It does not change your score.</p>}
      {closed && (
        <section aria-labelledby="h-closed">
          <h1 id="h-closed" className="text-3xl font-semibold">{activity.title}</h1>
          {activity.instructions && <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{activity.instructions}</p>}
          <p className="mt-3 text-sm">This activity is closed. Your attempts are below.</p>
        </section>
      )}
      {activity && !closed && CODE_TYPES.includes(activity.activityType) && (result ? (
        <section className={card} aria-labelledby="h-done">
          <h1 id="h-done" className="text-2xl font-semibold">Submitted</h1>
          <p role="status" className="mt-2 text-muted-foreground">{resultSummary(result, activity.maxScore)}</p>
          <button className={`${btn} mt-4`} onClick={() => setResult(null)}>Try again</button>
        </section>
      ) : (
        <section aria-labelledby="h-task">
          <h1 id="h-task" className="text-3xl font-semibold">{activity.title}</h1>
          {activity.instructions && <p className="mb-4 whitespace-pre-wrap text-muted-foreground">{activity.instructions}</p>}
          <Hint text={activity.hints} />
          {error && <p role="alert" className="alert">{error}</p>}
          <div className="h-[32rem] overflow-hidden rounded border border-border">
            <PracticePanel task={{ activity, onSubmit: async (source) => {
              setError('');
              try { setResult(await submitCode(activity, source)); } catch (err) { setError(submitError(err)); }
            } }} />
          </div>
        </section>
      ))}
      {!closed && activity?.activityType === 'Practice' && (
        <section aria-labelledby="h-practice">
          <h1 id="h-practice" className="text-3xl font-semibold">{activity.title}</h1>
          {activity.instructions && <p className="mb-2 whitespace-pre-wrap text-muted-foreground">{activity.instructions}</p>}
          <p className="mb-4 text-sm text-muted-foreground">Practice is not graded. Your draft is saved as you type.</p>
          <Hint text={activity.hints} />
          <div className="h-[32rem] overflow-hidden rounded border border-border">
            <PracticePanel task={{ activity }} />
          </div>
        </section>
      )}
      {activity && !CODE_TYPES.includes(activity.activityType) && !['Quiz', 'Assignment', 'Practice'].includes(activity.activityType) && <p className="text-muted-foreground">This activity cannot be submitted. Go back and open it from the topic's assessments.</p>}
      {!closed && activity?.activityType === 'Assignment' && (
        <AssignmentForm activity={activity} result={result} onResult={setResult} />
      )}
      {!closed && activity?.activityType === 'Quiz' && (result ? (
        <section className={card} aria-labelledby="h-done">
          <h1 id="h-done" className="text-2xl font-semibold">Submitted</h1>
          <p role="status" className="mt-2 text-muted-foreground">{resultSummary(result, activity.maxScore)}</p>
          <button className={`${btn} mt-4`} onClick={() => setResult(null)}>Try again</button>
        </section>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <h1 className="text-3xl font-semibold">{activity.title}</h1>
          {activity.instructions && <p className="text-muted-foreground">{activity.instructions}</p>}
          <Hint text={activity.hints} />
          {questions.map((q, i) => (
            <fieldset key={q.questionId} className={card}>
              <legend className="float-left mb-2 w-full font-semibold">{i + 1}. {q.questionText}</legend>
              {q.options.map((o) => (
                <label key={o.optionId} className="clear-left mt-2 flex items-center gap-2 text-sm">
                  <input type="radio" name={`q-${q.questionId}`} value={o.optionId}
                    checked={selected[q.questionId]?.[0] === o.optionId} onChange={() => toggle(q.questionId, o.optionId)} />
                  {o.optionText}
                </label>
              ))}
            </fieldset>
          ))}
          <button type="submit" disabled={busy || questions.length === 0 || questions.some((q) => !selected[q.questionId]?.length)} className={btn}>
            {busy ? 'Submitting…' : 'Submit answers'}
          </button>
        </form>
      ))}
      {activity && [...CODE_TYPES, 'Quiz', 'Assignment'].includes(activity.activityType) && (
        <Attempts activity={activity} latest={result?.submissionId} />
      )}
    </Shell>
  );
}

function AssignmentForm({ activity, result, onResult }) {
  const [content, setContent] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const draft = useDraft(activity.activityId, setContent);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try { onResult(await submitAssignment(activity.activityId, content)); }
    catch (err) { setError(submitError(err)); }
    finally { setBusy(false); }
  };

  return (
    <section aria-labelledby="h-assignment">
      <h1 id="h-assignment" className="text-3xl font-semibold">{activity.title}</h1>
      {activity.instructions && <p className="mb-4 whitespace-pre-wrap text-muted-foreground">{activity.instructions}</p>}
      <Hint text={activity.hints} />
      {result ? (
        <div className={card}>
          <p role="status">Submitted. Your faculty will grade it; the score and feedback appear below.</p>
          <button className={`${btn} mt-4`} onClick={() => onResult(null)}>Submit another attempt</button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <label htmlFor="answer" className="block text-sm font-medium">Your answer</label>
          <textarea id="answer" rows={12} className={input} value={content} onChange={(e) => { setContent(e.target.value); draft.edit(e.target.value); }} />
          <p role="status" className="text-xs text-muted-foreground">{draft.note}</p>
          {error && <p role="alert" className="alert">{error}</p>}
          <button type="submit" disabled={busy || !content.trim()} className={btn}>{busy ? 'Submitting…' : 'Submit assignment'}</button>
        </form>
      )}
    </section>
  );
}

/** The student's own attempts with score and faculty feedback (FR3.4, FR3.6). `latest` reloads the list after a submit. */
function Attempts({ activity, latest }) {
  const [attempts, setAttempts] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    loadAttempts(activity.activityId)
      .then((rows) => { if (!ignore) { setAttempts(rows); setError(''); } })
      .catch((e) => { if (!ignore) setError(e.message); });
    return () => { ignore = true; };
  }, [activity.activityId, latest]);

  if (error) return <p role="alert" className="alert mt-6">Could not load your attempts: {error}</p>;
  if (!attempts?.length) return null;
  return (
    <section aria-labelledby="h-attempts" className={`${card} mt-6`}>
      <h2 id="h-attempts" className="text-lg font-semibold">Your attempts</h2>
      <ul className="mt-2 divide-y divide-border text-sm">
        {[...attempts].reverse().map((a) => (
          <li key={a.submissionId} className="py-3">
            <p className="font-medium">
              Attempt {a.attemptNo} · {a.score != null ? `${a.score} / ${activity.maxScore}` : 'Waiting for grading'}
              <span className="font-normal text-muted-foreground"> · {new Date(a.submittedAt).toLocaleString()}</span>
            </p>
            {activity.activityType !== 'Quiz' && a.submittedContent && (
              <details className="mt-1">
                <summary className="cursor-pointer text-primary">What you submitted</summary>
                <pre tabIndex={0} className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap rounded border border-border p-3 font-mono text-xs">{a.submittedContent}</pre>
              </details>
            )}
            {a.feedback && <p className="mt-1 whitespace-pre-wrap text-muted-foreground">Feedback: {a.feedback}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
