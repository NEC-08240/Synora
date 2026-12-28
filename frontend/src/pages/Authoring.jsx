import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import Shell, { input } from '../components/Shell.jsx';
import { ErrorState, ListState, Panel, RowsSkeleton, StaffHeader, StatusBadge, useLoad } from '../components/staff.jsx';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useAuth } from '../auth.jsx';
import {
  ACTIVITY_TYPES, canArchive, canPublish, createActivity, emptyOption, emptyQuestion, errorText, expectedResultText, fromQuestions,
  createTopic, isEditable, isGradedType, nextOrder, renameTopic, setTopicStatus, loadActivityForEdit, loadTopicActivities, loadTopics, questionPointsTotal, saveQuestions, saveSqlSpec,
  saveTestCases, setStatus, toActivityBody, toQuestionsBody, toTestCasesBody, updateActivity, validateActivity, validateQuestions,
  validateSqlSpec, validateTestCases,
} from '../authoring.js';

const CRUMBS = [['/manage', 'Overview']];
const mono = `${input} font-mono`;
const FieldError = ({ id, children }) => (children ? <p id={id} className="mt-1 text-sm text-error">{children}</p> : null);
const Locked = () => <p className="text-sm text-muted-foreground">Only Draft activities can be edited.</p>;

/** aria-live status line plus alert; `saving` | `saved` text | error text. */
function Status({ status, error }) {
  return (
    <div className="mt-3 min-h-6">
      <p role="status" aria-live="polite" className="text-sm text-muted-foreground">{status}</p>
      {error && <p role="alert" className="alert mt-2">{error}</p>}
    </div>
  );
}

/** /manage/subjects/:subjectId : topics of one subject, each linking to its activities. */
export function SubjectTopics() {
  const { subjectId } = useParams();
  const { data, error, reload } = useLoad(() => loadTopics(subjectId), subjectId);
  const faculty = useAuth().user?.role === 'Faculty';
  const [msg, setMsg] = useState({ status: '', error: '' });
  const run = async (action, done) => {
    setMsg({ status: 'Saving', error: '' });
    try {
      await action();
      setMsg({ status: done, error: '' });
      reload();
    } catch (e) {
      setMsg({ status: '', error: errorText(e) });
    }
  };
  const add = (e) => {
    e.preventDefault();
    const el = e.currentTarget;
    const title = new FormData(el).get('title');
    run(async () => { await createTopic(subjectId, { title, orderIndex: nextOrder(data) }); el.reset(); }, 'Topic added as a draft.');
  };
  const rename = (t) => {
    const title = window.prompt('New title for this topic', t.title)?.trim().slice(0, 150);
    if (title && title !== t.title) run(() => renameTopic(t.topicId, title), 'Topic renamed.');
  };
  return (
    <Shell title="Topics">
      <StaffHeader title="Topics" crumbs={CRUMBS}>Manage each topic's lessons and activities.</StaffHeader>
      <Panel id="h-topics" title={data ? `Topics (${data.length})` : 'Topics'}>
        <ListState data={data} error={error} onRetry={reload} loading="Loading topics" empty="This subject has no topics yet." />
        {data?.length > 0 && (
          <ul className="divide-y divide-border">
            {data.map((t) => (
              <li key={t.topicId} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <span className="font-medium">{t.title}</span>
                <span className="flex flex-wrap items-center gap-3">
                  <StatusBadge status={t.status} />
                  {['lessons', 'activities'].map((kind) => (
                    <Link key={kind} to={`/manage/topics/${t.topicId}/${kind}`} className="text-sm capitalize text-primary underline" aria-label={`${kind} of ${t.title}`}>{kind}</Link>
                  ))}
                  {faculty && <Button variant="outline" size="sm" aria-label={`Rename ${t.title}`} onClick={() => rename(t)}>Rename</Button>}
                  {faculty && (t.status === 'Published'
                    ? <Button variant="outline" size="sm" onClick={() => window.confirm(`Archive the topic "${t.title}"? Students will no longer see it.`) && run(() => setTopicStatus(t.topicId, 'Archived'), 'Topic archived.')}>Archive</Button>
                    : <Button variant="outline" size="sm" onClick={() => run(() => setTopicStatus(t.topicId, 'Published'), 'Topic published.')}>Publish</Button>)}
                </span>
              </li>
            ))}
          </ul>
        )}
        {faculty && data && (
          <form className="flex flex-wrap items-end gap-3 border-t border-border px-5 py-4" onSubmit={add}>
            <label className="grow text-sm font-medium">New topic title<input className={`${input} mt-1`} name="title" required maxLength={150} /></label>
            <Button type="submit">Add topic</Button>
          </form>
        )}
      </Panel>
      <Status status={msg.status} error={msg.error} />
    </Shell>
  );
}

/** /manage/topics/:topicId/activities : list with publish / archive actions. Archive, never delete. */
export function TopicActivities() {
  const { topicId } = useParams();
  const { user } = useAuth();
  const faculty = user?.role === 'Faculty'; // admin is read-only for authoring (server returns 403)
  const { data, error, reload, setData } = useLoad(() => loadTopicActivities(topicId), topicId);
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

  const add = faculty && <Button asChild size="sm"><Link to={`/manage/topics/${topicId}/activities/new`}><Plus aria-hidden="true" />New activity</Link></Button>;
  return (
    <Shell title="Activities">
      <StaffHeader title="Activities" crumbs={CRUMBS} actions={add}>Draft, publish and archive the activities in this topic.</StaffHeader>
      <Panel id="h-act" title="Activities">
        <ListState data={data} error={error} onRetry={reload} loading="Loading activities" empty="No activities in this topic yet." emptyHint={faculty ? 'Create one with New activity.' : undefined} />
        {data?.length > 0 && (
          <Table label="Activities">
            <TableHeader><TableRow>
              <TableHead scope="col">Activity</TableHead><TableHead scope="col">Type</TableHead>
              <TableHead scope="col">Status</TableHead><TableHead scope="col" className="text-right">Actions</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {data.map((a) => (
                <TableRow key={a.activityId}>
                  <TableCell as="th" scope="row" className="font-medium">{a.title}</TableCell>
                  <TableCell className="text-muted-foreground">{a.activityType}</TableCell>
                  <TableCell><StatusBadge status={a.status} /></TableCell>
                  <TableCell>
                    <div className="flex flex-wrap justify-end gap-2">
                      {faculty && a.status === 'Draft' && <Button asChild variant="outline" size="sm"><Link to={`/manage/activities/${a.activityId}/edit`} aria-label={`Edit ${a.title}`}>Edit</Link></Button>}
                      {faculty && canPublish(a) && <Button variant="outline" size="sm" disabled={busy === a.activityId} aria-label={`Publish ${a.title}`} onClick={() => change(a, 'Published')}>Publish</Button>}
                  {faculty && a.status === 'Published' && <Button variant="outline" size="sm" disabled={busy === a.activityId} aria-label={`Move ${a.title} back to draft`} onClick={() => window.confirm(`Move "${a.title}" back to draft? Students will no longer see it until you publish it again. This only works if nobody has started it.`) && change(a, 'Draft')}>Back to draft</Button>}
                      {faculty && canArchive(a) && <Button variant="outline" size="sm" disabled={busy === a.activityId} aria-label={`Archive ${a.title}`} onClick={() => window.confirm(`Archive "${a.title}"? Students can no longer attempt it; their past attempts and grades stay visible.`) && change(a, 'Archived')}>Archive</Button>}
                      {a.status === 'Published' && a.activityType !== 'Practice' && <Button asChild variant="outline" size="sm"><Link to={`/manage/activities/${a.activityId}/submissions`} aria-label={`Submissions for ${a.title}`}>Submissions</Link></Button>}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>
      <Status status={msg.status} error={msg.error} />
    </Shell>
  );
}

const BLANK = { title: '', instructions: '', activityType: 'Quiz', maxScore: '', timeLimitMs: '', starterCode: '', hints: '' };
const toForm = (a) => ({ title: a.title, instructions: a.instructions, activityType: a.activityType, maxScore: a.maxScore ?? '', timeLimitMs: a.timeLimitMs ?? '', starterCode: a.starterCode ?? '', hints: a.hints ?? '' });

function Field({ id, name, errors, children }) {
  return <div className="grid gap-1.5"><Label htmlFor={id}>{name}</Label>{children}<FieldError id={`${id}-err`}>{errors[id.replace('f-', '')]}</FieldError></div>;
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
    <Panel id="h-details" title="Details">
      <form onSubmit={submit} noValidate aria-labelledby="h-details" className="grid gap-4 p-5">
        <Field id="f-title" name="Title" errors={errors}><Input className="bg-card" maxLength={200} {...bind('title')} /></Field>
        <Field id="f-instructions" name="Instructions" errors={errors}><textarea className={input} rows={5} {...bind('instructions')} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="f-activityType" name="Type" errors={errors}>
            <Select value={form.activityType} onValueChange={(v) => setForm((f) => ({ ...f, activityType: v }))} disabled={!creating}>
              <SelectTrigger id="f-activityType" className="w-full bg-card"><SelectValue /></SelectTrigger>
              <SelectContent>{ACTIVITY_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field id="f-timeLimitMs" name="Time limit (ms, optional)" errors={errors}><Input className="bg-card" inputMode="numeric" {...bind('timeLimitMs')} /></Field>
          {showScore && <Field id="f-maxScore" name="Max score" errors={errors}><Input className="bg-card" type="number" min="0" step="any" {...bind('maxScore')} /></Field>}
        </div>
        {form.activityType === 'Quiz' && <p className="text-sm text-muted-foreground">Quiz max score is the sum of the question points.</p>}
        {form.activityType === 'Coding' || form.activityType === 'Practice'
          ? <Field id="f-starterCode" name="Starter code (optional)" errors={errors}><textarea className={mono} rows={6} {...bind('starterCode')} /></Field> : null}
        <Field id="f-hints" name="Hint shown to students (optional)" errors={errors}><textarea className={input} rows={3} {...bind('hints')} /></Field>
        {locked ? <Locked /> : <Button type="submit" className="w-fit">{creating ? 'Create draft' : 'Save details'}</Button>}
        <Status status={msg.status} error={msg.error} />
      </form>
    </Panel>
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
    <Panel id="h-quiz" title="Questions" action={<span className="text-sm text-muted-foreground tabular-nums">Total points: {questionPointsTotal(qs)}</span>}>
      <div className="grid gap-4 p-5">
        <p className="text-sm text-muted-foreground">Each question needs exactly one correct option.</p>
        {qs.length === 0 && <p role="status" className="text-muted-foreground">No questions yet.</p>}
        {qs.map((q, i) => (
          <fieldset key={i} disabled={locked} className="grid gap-3 rounded-md border border-border p-4">
            <legend className="px-1 text-sm font-medium">Question {i + 1}</legend>
            <div className="grid gap-1.5"><Label htmlFor={`q${i}-text`}>Question text</Label>
              <textarea id={`q${i}-text`} className={input} rows={2} value={q.questionText} onChange={(e) => patch(i, (x) => ({ ...x, questionText: e.target.value }))} /></div>
            <div className="grid gap-1.5"><Label htmlFor={`q${i}-points`}>Points</Label>
              <Input id={`q${i}-points`} className="max-w-32 bg-card" type="number" min="0" step="any" value={q.points} onChange={(e) => patch(i, (x) => ({ ...x, points: e.target.value }))} /></div>
            <div className="grid gap-1.5"><Label htmlFor={`q${i}-expl`}>Explanation (optional)</Label>
              <textarea id={`q${i}-expl`} className={input} rows={2} value={q.explanation} onChange={(e) => patch(i, (x) => ({ ...x, explanation: e.target.value }))} /></div>
            <p className="text-sm font-medium" id={`q${i}-opts`}>Options (select the correct one)</p>
            <div role="radiogroup" aria-labelledby={`q${i}-opts`} className="grid gap-2">
              {q.options.map((o, k) => (
                <div key={k} className="flex items-center gap-2">
                  <input type="radio" className="size-4 accent-primary" name={`q${i}-correct`} aria-label={`Option ${k + 1} is correct`} checked={o.isCorrect} onChange={() => patch(i, (x) => ({ ...x, options: x.options.map((p, m) => ({ ...p, isCorrect: m === k })) }))} />
                  <Input className="bg-card" aria-label={`Question ${i + 1} option ${k + 1} text`} value={o.optionText} onChange={(e) => patch(i, (x) => ({ ...x, options: x.options.map((p, m) => (m === k ? { ...p, optionText: e.target.value } : p)) }))} />
                  <Button type="button" variant="outline" size="sm" aria-label={`Remove option ${k + 1} of question ${i + 1}`} onClick={() => patch(i, (x) => ({ ...x, options: x.options.filter((_, m) => m !== k) }))}>Remove</Button>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => patch(i, (x) => ({ ...x, options: [...x.options, emptyOption()] }))}>Add option</Button>
              <Button type="button" variant="outline" size="sm" onClick={() => setQs((all) => all.filter((_, j) => j !== i))}>Remove question</Button>
            </div>
            <FieldError>{check.perQuestion[i]}</FieldError>
          </fieldset>
        ))}
        {!locked && (
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => setQs((all) => [...all, emptyQuestion()])}>Add question</Button>
            <Button type="button" onClick={save}>Save questions</Button>
          </div>
        )}
        {locked && <Locked />}
        <Status status={msg.status} error={msg.error} />
      </div>
    </Panel>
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
    <Panel id="h-tc" title="Test cases">
      <div className="grid gap-4 p-5">
        <p className="text-sm text-muted-foreground">Hidden from students. Saving replaces the full list.</p>
        {cases.length === 0 && <p role="status" className="text-muted-foreground">No test cases yet.</p>}
        {cases.map((c, i) => (
          <fieldset key={i} disabled={locked} className="grid gap-3 rounded-md border border-border p-4 sm:grid-cols-2">
            <legend className="px-1 text-sm font-medium">Test case {i + 1}</legend>
            <div className="grid gap-1.5"><Label htmlFor={`tc${i}-in`}>Input (optional)</Label>
              <textarea id={`tc${i}-in`} className={mono} rows={2} value={c.inputData} onChange={(e) => patch(i, 'inputData', e.target.value)} /></div>
            <div className="grid gap-1.5"><Label htmlFor={`tc${i}-out`}>Expected output</Label>
              <textarea id={`tc${i}-out`} className={mono} rows={2} value={c.expectedOutput} onChange={(e) => patch(i, 'expectedOutput', e.target.value)} /></div>
            <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => setCases((all) => all.filter((_, j) => j !== i))}>Remove test case</Button>
          </fieldset>
        ))}
        {!locked && (
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => setCases((all) => [...all, { inputData: '', expectedOutput: '' }])}>Add test case</Button>
            <Button type="button" onClick={save}>Save test cases</Button>
          </div>
        )}
        {locked && <Locked />}
        <Status status={msg.status} error={msg.error} />
      </div>
    </Panel>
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
    <Panel id="h-sql" title="SQL task spec">
      <form onSubmit={save} noValidate aria-labelledby="h-sql" className="grid gap-4 p-5">
        <fieldset disabled={locked} className="grid gap-4">
          <div className="grid gap-1.5"><Label htmlFor="sql-setup">Setup script</Label>
            <textarea id="sql-setup" className={mono} rows={8} value={setup} onChange={(e) => setSetup(e.target.value)} /></div>
          <div className="grid gap-1.5"><Label htmlFor="sql-expected">Expected result (JSON: columns, rows, orderMatters)</Label>
            <textarea id="sql-expected" className={mono} rows={8} value={expected} onChange={(e) => setExpected(e.target.value)} /></div>
        </fieldset>
        {locked ? <Locked /> : <Button type="submit" className="w-fit">Save SQL spec</Button>}
        <Status status={msg.status} error={msg.error} />
      </form>
    </Panel>
  );
}

/** New: /manage/topics/:topicId/activities/new. Edit: /manage/activities/:activityId/edit. Faculty only (Admin is read-only). */
export function ActivityEditor() {
  const { topicId, activityId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, error, reload, setData } = useLoad(() => (activityId ? loadActivityForEdit(activityId) : Promise.resolve(null)), activityId ?? 'new');
  const back = `/manage/topics/${data?.topicId ?? topicId}/activities`;
  const merge = (patch) => setData({ ...data, ...patch });
  const creating = !activityId;
  const title = creating ? 'New activity' : 'Edit activity';
  const crumbs = [...CRUMBS, [back, 'Activities']];

  if (user?.role !== 'Faculty') {
    return <Shell title="Author"><StaffHeader title="Author" crumbs={CRUMBS} /><p role="alert" className="alert">Only faculty can author activities.</p></Shell>;
  }
  return (
    <Shell title={title}>
      <StaffHeader title={title} crumbs={crumbs} actions={data && <StatusBadge status={data.status} />}>
        {data ? data.title : 'Start with the details; questions, test cases or the SQL spec come after the draft is saved.'}
      </StaffHeader>
      {error && <Card className="py-0"><ErrorState error={error} onRetry={reload} /></Card>}
      {!creating && !data && !error && <Card className="py-0"><RowsSkeleton rows={6} label="Loading activity" /></Card>}
      {(creating || data) && (
        <div className="grid gap-4">
          <DetailsForm key={data?.activityId ?? 'new'} activity={data} topicId={topicId}
            onSaved={(saved) => (creating ? navigate(`/manage/activities/${saved.activityId}/edit`, { replace: true }) : merge(saved))} />
          {data?.activityType === 'Quiz' && <QuizEditor activity={data} onSaved={merge} />}
          {data?.activityType === 'Coding' && <TestCaseEditor activity={data} />}
          {data?.activityType === 'SQL' && <SqlSpecEditor activity={data} />}
          {data && <p className="text-sm text-muted-foreground">Publish or archive from the <Link className="text-primary underline" to={back}>activity list</Link>.</p>}
        </div>
      )}
    </Shell>
  );
}
