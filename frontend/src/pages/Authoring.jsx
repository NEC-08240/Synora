import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Shell, { btn, card, input } from '../components/Shell.jsx';
import { useAuth } from '../auth.jsx';
import {
  ACTIVITY_TYPES, canArchive, canPublish, createActivity, emptyOption, emptyQuestion, errorText, expectedResultText, fromQuestions,
  isEditable, isGradedType, loadActivityForEdit, loadTopicActivities, loadTopics, questionPointsTotal, saveQuestions, saveSqlSpec,
  saveTestCases, setStatus, toActivityBody, toQuestionsBody, toTestCasesBody, updateActivity, validateActivity, validateQuestions,
  validateSqlSpec, validateTestCases,
} from '../authoring.js';

const secondary = 'rounded-md border border-border px-3 py-1 text-sm hover:border-primary hover:text-primary disabled:opacity-50';
const label = 'mb-1 block text-sm font-medium';
const FieldError = ({ id, children }) => (children ? <p id={id} className="mt-1 text-sm text-error">{children}</p> : null);

/** Loads once per key with loading/error state. */
function useLoad(load, key) {
  const [state, setState] = useState({ data: null, error: '' });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let ignore = false;
    setState({ data: null, error: '' });
    load().then((data) => { if (!ignore) setState({ data, error: '' }); }).catch((e) => { if (!ignore) setState({ data: null, error: e.message }); });
    return () => { ignore = true; };
  }, [key, tick]); // eslint-disable-line -- load is rebuilt each render; key is the real dependency
  return { ...state, reload: () => setTick((t) => t + 1), setData: (data) => setState({ data, error: '' }) };
}

/** aria-live status line plus alert; `saving` | `saved` text | error text. */
function Status({ status, error }) {
  return (
    <div className="mt-3 min-h-6">
      <p role="status" aria-live="polite" className="text-sm text-muted">{status}</p>
      {error && <p role="alert" className="alert mt-2">{error}</p>}
    </div>
  );
}

function Back({ to, children }) {
  return <p className="mb-4"><Link to={to} className="text-sm text-primary hover:underline">{children}</Link></p>;
}

/** /manage/subjects/:subjectId : topics of one subject, each linking to its activities. */
export function SubjectTopics() {
  const { subjectId } = useParams();
  const { data, error } = useLoad(() => loadTopics(subjectId), subjectId);
  return (
    <Shell title="Topics">
      <h1 className="mb-2 text-2xl font-semibold">Topics</h1>
      <Back to="/manage">Back to manage</Back>
      {error && <p role="alert" className="alert">{error}</p>}
      {!data && !error && <p role="status" className="text-muted">Loading topics…</p>}
      {data?.length === 0 && <p role="status" className="text-muted">This subject has no topics yet.</p>}
      <ul className="grid gap-3">
        {data?.map((t) => (
          <li key={t.topicId} className={`${card} flex items-center justify-between`}>
            <span><span className="font-medium">{t.title}</span> <span className="text-sm text-muted">· {t.status}</span></span>
            <Link to={`/manage/topics/${t.topicId}/activities`} aria-label={`Activities for ${t.title}`} className="text-primary hover:underline">Activities</Link>
          </li>
        ))}
      </ul>
    </Shell>
  );
}

/** /manage/topics/:topicId/activities : list with publish / archive actions. Archive, never delete. */
export function TopicActivities() {
  const { topicId } = useParams();
  const { user } = useAuth();
  const faculty = user?.role === 'Faculty'; // admin is read-only for authoring (server returns 403)
  const { data, error, setData } = useLoad(() => loadTopicActivities(topicId), topicId);
  const [busy, setBusy] = useState(0);
  const [msg, setMsg] = useState({ status: '', error: '' });

  async function change(a, status) {
    setBusy(a.activityId);
    setMsg({ status: `Updating ${a.title}…`, error: '' });
    try {
      const updated = await setStatus(a.activityId, status);
      setData(data.map((x) => (x.activityId === a.activityId ? { ...x, status: updated.status } : x)));
      setMsg({ status: `${a.title} is now ${updated.status}.`, error: '' });
    } catch (e) {
      setMsg({ status: '', error: errorText(e) });
    } finally { setBusy(0); }
  }

  return (
    <Shell title="Activities">
      <h1 className="mb-2 text-2xl font-semibold">Activities</h1>
      <Back to="/manage">Back to manage</Back>
      {faculty && <p className="mb-4"><Link to={`/manage/topics/${topicId}/activities/new`} className={`${btn} inline-block`}>New activity</Link></p>}
      {error && <p role="alert" className="alert">{error}</p>}
      {!data && !error && <p role="status" className="text-muted">Loading activities…</p>}
      {data?.length === 0 && <p role="status" className="text-muted">No activities in this topic yet.</p>}
      {data?.length > 0 && (
        <section aria-labelledby="h-act" className={`${card} overflow-x-auto`}>
          <h2 id="h-act" className="sr-only">Activities</h2>
          <table className="w-full text-left text-sm">
            <thead className="text-muted"><tr>
              <th scope="col" className="py-2 pr-4">Activity</th><th scope="col" className="py-2 pr-4">Type</th>
              <th scope="col" className="py-2 pr-4">Status</th><th scope="col" className="py-2">Actions</th>
            </tr></thead>
            <tbody>
              {data.map((a) => (
                <tr key={a.activityId} className="border-t border-border">
                  <th scope="row" className="py-3 pr-4 font-medium">{a.title}</th>
                  <td className="py-3 pr-4">{a.activityType}</td>
                  <td className="py-3 pr-4">{a.status}</td>
                  <td className="flex flex-wrap gap-2 py-3">
                    {faculty && a.status === 'Draft' && <Link to={`/manage/activities/${a.activityId}/edit`} aria-label={`Edit ${a.title}`} className={secondary}>Edit</Link>}
                    {faculty && canPublish(a) && <button className={secondary} disabled={busy === a.activityId} aria-label={`Publish ${a.title}`} onClick={() => change(a, 'Published')}>Publish</button>}
                    {faculty && canArchive(a) && <button className={secondary} disabled={busy === a.activityId} aria-label={`Archive ${a.title}`} onClick={() => change(a, 'Archived')}>Archive</button>}
                    {a.status === 'Published' && <Link to={`/manage/activities/${a.activityId}/submissions`} aria-label={`Submissions for ${a.title}`} className={secondary}>Submissions</Link>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      <Status status={msg.status} error={msg.error} />
    </Shell>
  );
}

const BLANK = { title: '', instructions: '', activityType: 'Quiz', maxScore: '', timeLimitMs: '', starterCode: '', hints: '' };
const toForm = (a) => ({ title: a.title, instructions: a.instructions, activityType: a.activityType, maxScore: a.maxScore ?? '', timeLimitMs: a.timeLimitMs ?? '', starterCode: a.starterCode ?? '', hints: a.hints ?? '' });

function Field({ id, name, errors, children }) {
  return <div className="mb-4"><label htmlFor={id} className={label}>{name}</label>{children}<FieldError id={`${id}-err`}>{errors[id.replace('f-', '')]}</FieldError></div>;
}

function DetailsForm({ activity, topicId, onSaved }) {
  const creating = !activity;
  const [form, setForm] = useState(activity ? toForm(activity) : BLANK);
  const [errors, setErrors] = useState({});
  const [msg, setMsg] = useState({ status: '', error: '' });
  const locked = !creating && !isEditable(activity);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const bind = (k) => ({ id: `f-${k}`, value: form[k], onChange: set(k), disabled: locked, 'aria-invalid': errors[k] ? true : undefined, 'aria-describedby': errors[k] ? `f-${k}-err` : undefined });
  const showScore = isGradedType(form.activityType) && form.activityType !== 'Quiz';

  async function submit(e) {
    e.preventDefault();
    const errs = validateActivity(form);
    setErrors(errs);
    if (Object.keys(errs).length) { setMsg({ status: '', error: 'Fix the highlighted fields.' }); return; }
    setMsg({ status: 'Saving…', error: '' });
    try {
      const body = toActivityBody(form, { creating });
      const saved = creating ? await createActivity(topicId, body) : await updateActivity(activity.activityId, body);
      setMsg({ status: 'Saved.', error: '' });
      onSaved(saved);
    } catch (err) { setMsg({ status: '', error: errorText(err) }); }
  }

  return (
    <form onSubmit={submit} noValidate aria-labelledby="h-details" className={card}>
      <h2 id="h-details" className="mb-4 text-lg font-semibold">Details</h2>
      <Field id="f-title" name="Title" errors={errors}><input className={input} maxLength={200} {...bind('title')} /></Field>
      <Field id="f-instructions" name="Instructions" errors={errors}><textarea className={input} rows={5} {...bind('instructions')} /></Field>
      <Field id="f-activityType" name="Type" errors={errors}>
        <select className={input} {...bind('activityType')} disabled={!creating}>{ACTIVITY_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
      </Field>
      {showScore && <Field id="f-maxScore" name="Max score" errors={errors}><input className={input} type="number" min="0" step="any" {...bind('maxScore')} /></Field>}
      {form.activityType === 'Quiz' && <p className="mb-4 text-sm text-muted">Quiz max score is the sum of the question points.</p>}
      <Field id="f-timeLimitMs" name="Time limit (ms, optional)" errors={errors}><input className={input} inputMode="numeric" {...bind('timeLimitMs')} /></Field>
      {form.activityType === 'Coding' || form.activityType === 'Practice'
        ? <Field id="f-starterCode" name="Starter code (optional)" errors={errors}><textarea className={`${input} font-mono`} rows={6} {...bind('starterCode')} /></Field> : null}
      <Field id="f-hints" name="Hints (optional)" errors={errors}><textarea className={input} rows={3} {...bind('hints')} /></Field>
      <p className="mb-2 text-sm text-muted">The API has no due date field, so none is stored.</p>
      {locked ? <p className="text-sm text-muted">Only Draft activities can be edited.</p> : <button className={btn} type="submit">{creating ? 'Create draft' : 'Save details'}</button>}
      <Status status={msg.status} error={msg.error} />
    </form>
  );
}

function QuizEditor({ activity, onSaved }) {
  const [qs, setQs] = useState(() => fromQuestions(activity.questions));
  const [check, setCheck] = useState({ ok: true, message: '', perQuestion: [] });
  const [msg, setMsg] = useState({ status: '', error: '' });
  const locked = !isEditable(activity);
  const patch = (i, fn) => setQs((all) => all.map((q, j) => (j === i ? fn(q) : q)));

  async function save() {
    const c = validateQuestions(qs);
    setCheck(c);
    if (!c.ok) { setMsg({ status: '', error: c.message || 'Fix the highlighted questions.' }); return; }
    setMsg({ status: 'Saving…', error: '' });
    try {
      const saved = await saveQuestions(activity.activityId, toQuestionsBody(qs));
      setQs(fromQuestions(saved));
      setMsg({ status: 'Questions saved.', error: '' });
      onSaved({ questions: saved, maxScore: questionPointsTotal(fromQuestions(saved)) });
    } catch (e) { setMsg({ status: '', error: errorText(e) }); }
  }

  return (
    <section aria-labelledby="h-quiz" className={`${card} mt-6`}>
      <h2 id="h-quiz" className="mb-1 text-lg font-semibold">Questions</h2>
      <p className="mb-4 text-sm text-muted">Total points: {questionPointsTotal(qs)}. Each question needs exactly one correct option.</p>
      {qs.length === 0 && <p role="status" className="mb-4 text-muted">No questions yet.</p>}
      {qs.map((q, i) => (
        <fieldset key={i} disabled={locked} className="mb-4 rounded-md border border-border p-4">
          <legend className="px-1 text-sm font-medium">Question {i + 1}</legend>
          <label htmlFor={`q${i}-text`} className={label}>Question text</label>
          <textarea id={`q${i}-text`} className={input} rows={2} value={q.questionText} onChange={(e) => patch(i, (x) => ({ ...x, questionText: e.target.value }))} />
          <label htmlFor={`q${i}-points`} className={`${label} mt-3`}>Points</label>
          <input id={`q${i}-points`} className={`${input} max-w-32`} type="number" min="0" step="any" value={q.points} onChange={(e) => patch(i, (x) => ({ ...x, points: e.target.value }))} />
          <label htmlFor={`q${i}-expl`} className={`${label} mt-3`}>Explanation (optional)</label>
          <textarea id={`q${i}-expl`} className={input} rows={2} value={q.explanation} onChange={(e) => patch(i, (x) => ({ ...x, explanation: e.target.value }))} />
          <p className="mb-1 mt-3 text-sm font-medium" id={`q${i}-opts`}>Options (select the correct one)</p>
          <div role="radiogroup" aria-labelledby={`q${i}-opts`}>
            {q.options.map((o, k) => (
              <div key={k} className="mb-2 flex items-center gap-2">
                <input type="radio" name={`q${i}-correct`} aria-label={`Option ${k + 1} is correct`} checked={o.isCorrect} onChange={() => patch(i, (x) => ({ ...x, options: x.options.map((p, m) => ({ ...p, isCorrect: m === k })) }))} />
                <input className={input} aria-label={`Question ${i + 1} option ${k + 1} text`} value={o.optionText} onChange={(e) => patch(i, (x) => ({ ...x, options: x.options.map((p, m) => (m === k ? { ...p, optionText: e.target.value } : p)) }))} />
                <button type="button" className={secondary} aria-label={`Remove option ${k + 1} of question ${i + 1}`} onClick={() => patch(i, (x) => ({ ...x, options: x.options.filter((_, m) => m !== k) }))}>Remove</button>
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <button type="button" className={secondary} onClick={() => patch(i, (x) => ({ ...x, options: [...x.options, emptyOption()] }))}>Add option</button>
            <button type="button" className={secondary} onClick={() => setQs((all) => all.filter((_, j) => j !== i))}>Remove question</button>
          </div>
          <FieldError>{check.perQuestion[i]}</FieldError>
        </fieldset>
      ))}
      {!locked && (
        <div className="flex gap-2">
          <button type="button" className={secondary} onClick={() => setQs((all) => [...all, emptyQuestion()])}>Add question</button>
          <button type="button" className={btn} onClick={save}>Save questions</button>
        </div>
      )}
      {locked && <p className="text-sm text-muted">Only Draft activities can be edited.</p>}
      <Status status={msg.status} error={msg.error} />
    </section>
  );
}

function TestCaseEditor({ activity }) {
  const [cases, setCases] = useState(() => (activity.testCases ?? []).map((c) => ({ inputData: c.inputData ?? '', expectedOutput: c.expectedOutput })));
  const [msg, setMsg] = useState({ status: '', error: '' });
  const locked = !isEditable(activity);
  const patch = (i, k, v) => setCases((all) => all.map((c, j) => (j === i ? { ...c, [k]: v } : c)));

  async function save() {
    const problem = validateTestCases(cases);
    if (problem) { setMsg({ status: '', error: problem }); return; }
    setMsg({ status: 'Saving…', error: '' });
    try {
      const saved = await saveTestCases(activity.activityId, toTestCasesBody(cases));
      setCases(saved.map((c) => ({ inputData: c.inputData ?? '', expectedOutput: c.expectedOutput })));
      setMsg({ status: 'Test cases saved.', error: '' });
    } catch (e) { setMsg({ status: '', error: errorText(e) }); }
  }

  return (
    <section aria-labelledby="h-tc" className={`${card} mt-6`}>
      <h2 id="h-tc" className="mb-1 text-lg font-semibold">Test cases</h2>
      <p className="mb-4 text-sm text-muted">Hidden from students. Saving replaces the full list.</p>
      {cases.length === 0 && <p role="status" className="mb-4 text-muted">No test cases yet.</p>}
      {cases.map((c, i) => (
        <fieldset key={i} disabled={locked} className="mb-4 rounded-md border border-border p-4">
          <legend className="px-1 text-sm font-medium">Test case {i + 1}</legend>
          <label htmlFor={`tc${i}-in`} className={label}>Input (optional)</label>
          <textarea id={`tc${i}-in`} className={`${input} font-mono`} rows={2} value={c.inputData} onChange={(e) => patch(i, 'inputData', e.target.value)} />
          <label htmlFor={`tc${i}-out`} className={`${label} mt-3`}>Expected output</label>
          <textarea id={`tc${i}-out`} className={`${input} font-mono`} rows={2} value={c.expectedOutput} onChange={(e) => patch(i, 'expectedOutput', e.target.value)} />
          <button type="button" className={`${secondary} mt-3`} onClick={() => setCases((all) => all.filter((_, j) => j !== i))}>Remove test case</button>
        </fieldset>
      ))}
      {!locked && (
        <div className="flex gap-2">
          <button type="button" className={secondary} onClick={() => setCases((all) => [...all, { inputData: '', expectedOutput: '' }])}>Add test case</button>
          <button type="button" className={btn} onClick={save}>Save test cases</button>
        </div>
      )}
      {locked && <p className="text-sm text-muted">Only Draft activities can be edited.</p>}
      <Status status={msg.status} error={msg.error} />
    </section>
  );
}

function SqlSpecEditor({ activity }) {
  const [setup, setSetup] = useState(activity.sqlSpec?.setupScript ?? '');
  const [expected, setExpected] = useState(() => expectedResultText(activity.sqlSpec?.expectedResult));
  const [msg, setMsg] = useState({ status: '', error: '' });
  const locked = !isEditable(activity);

  async function save(e) {
    e.preventDefault();
    const r = validateSqlSpec(setup, expected);
    if (r.error) { setMsg({ status: '', error: r.error }); return; }
    setMsg({ status: 'Saving…', error: '' });
    try {
      const saved = await saveSqlSpec(activity.activityId, r.value);
      setExpected(expectedResultText(saved.expectedResult));
      setMsg({ status: 'SQL spec saved.', error: '' });
    } catch (err) { setMsg({ status: '', error: errorText(err) }); }
  }

  return (
    <form onSubmit={save} noValidate aria-labelledby="h-sql" className={`${card} mt-6`}>
      <h2 id="h-sql" className="mb-4 text-lg font-semibold">SQL task spec</h2>
      <fieldset disabled={locked}>
        <label htmlFor="sql-setup" className={label}>Setup script</label>
        <textarea id="sql-setup" className={`${input} font-mono`} rows={8} value={setup} onChange={(e) => setSetup(e.target.value)} />
        <label htmlFor="sql-expected" className={`${label} mt-4`}>Expected result (JSON: columns, rows, orderMatters)</label>
        <textarea id="sql-expected" className={`${input} font-mono`} rows={8} value={expected} onChange={(e) => setExpected(e.target.value)} />
      </fieldset>
      {locked ? <p className="mt-3 text-sm text-muted">Only Draft activities can be edited.</p> : <button className={`${btn} mt-4`} type="submit">Save SQL spec</button>}
      <Status status={msg.status} error={msg.error} />
    </form>
  );
}

/** New: /manage/topics/:topicId/activities/new. Edit: /manage/activities/:activityId/edit. Faculty only (Admin is read-only). */
export function ActivityEditor() {
  const { topicId, activityId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, error, setData } = useLoad(() => (activityId ? loadActivityForEdit(activityId) : Promise.resolve(null)), activityId ?? 'new');
  const back = `/manage/topics/${data?.topicId ?? topicId}/activities`;
  const merge = (patch) => setData({ ...data, ...patch });

  if (user?.role !== 'Faculty') return <Shell title="Author"><p role="alert" className="alert">Only faculty can author activities.</p></Shell>;
  const creating = !activityId;
  return (
    <Shell title={creating ? 'New activity' : 'Edit activity'}>
      <h1 className="mb-2 text-2xl font-semibold">{creating ? 'New activity' : 'Edit activity'}</h1>
      <Back to={back}>Back to activities</Back>
      {error && <p role="alert" className="alert">{error}</p>}
      {!creating && !data && !error && <p role="status" className="text-muted">Loading activity…</p>}
      {(creating || data) && (
        <>
          <DetailsForm key={data?.activityId ?? "new"} activity={data} topicId={topicId}
            onSaved={(saved) => (creating ? navigate(`/manage/activities/${saved.activityId}/edit`, { replace: true }) : merge(saved))} />
          {data?.activityType === 'Quiz' && <QuizEditor activity={data} onSaved={merge} />}
          {data?.activityType === 'Coding' && <TestCaseEditor activity={data} />}
          {data?.activityType === 'SQL' && <SqlSpecEditor activity={data} />}
          {data && <p className="mt-6 text-sm text-muted">Publish or archive from the <Link className="text-primary hover:underline" to={back}>activity list</Link>.</p>}
        </>
      )}
    </Shell>
  );
}
