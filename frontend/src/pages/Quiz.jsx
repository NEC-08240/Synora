import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Shell, { btn, card } from '../components/Shell.jsx';
import PracticePanel from '../components/PracticePanel.jsx';
import { activityError, loadActivity, resultSummary, submitQuiz, submitCode } from '../assessment.js';

const CODE_TYPES = ['Coding', 'SQL'];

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
    catch (err) { setError(activityError(err)); }
    finally { setBusy(false); }
  };

  return (
    <Shell title="Quiz">
      <p className="mb-4"><Link to={activity ? `/learn/topics/${activity.topicId}/activities` : '/learn'} className="text-sm text-primary hover:underline">Back to assessments</Link></p>
      {error && <p role="alert" className="alert">{error}</p>}
      {!activity && !error && <p role="status" className="text-muted-foreground">Loading quiz…</p>}
      {activity && CODE_TYPES.includes(activity.activityType) && (result ? (
        <section className={card} aria-labelledby="h-done">
          <h1 id="h-done" className="text-2xl font-semibold">Submitted</h1>
          <p role="status" className="mt-2 text-muted-foreground">{resultSummary(result, activity.maxScore)}</p>
          <button className={`${btn} mt-4`} onClick={() => setResult(null)}>Try again</button>
        </section>
      ) : (
        <section aria-labelledby="h-task">
          <h1 id="h-task" className="text-3xl font-semibold">{activity.title}</h1>
          {activity.instructions && <p className="mb-4 text-muted-foreground">{activity.instructions}</p>}
          <div className="h-[32rem] overflow-hidden rounded border border-border">
            <PracticePanel task={{ activity, onSubmit: async (source) => {
              setError('');
              try { setResult(await submitCode(activity, source)); } catch (err) { setError(activityError(err)); }
            } }} />
          </div>
        </section>
      ))}
      {activity && !CODE_TYPES.includes(activity.activityType) && activity.activityType !== 'Quiz' && <p className="text-muted-foreground">This activity is not a quiz. Go back and open it from the topic's assessments.</p>}
      {activity?.activityType === 'Quiz' && (result ? (
        <section className={card} aria-labelledby="h-done">
          <h1 id="h-done" className="text-2xl font-semibold">Submitted</h1>
          <p role="status" className="mt-2 text-muted-foreground">{resultSummary(result, activity.maxScore)}</p>
        </section>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <h1 className="text-3xl font-semibold">{activity.title}</h1>
          {activity.instructions && <p className="text-muted-foreground">{activity.instructions}</p>}
          {questions.map((q, i) => (
            <fieldset key={q.questionId} className={card}>
              <legend className="px-1 font-semibold">{i + 1}. {q.questionText}</legend>
              {q.options.map((o) => (
                <label key={o.optionId} className="mt-2 flex items-center gap-2 text-sm">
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
    </Shell>
  );
}
