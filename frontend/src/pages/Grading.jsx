import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Shell from '../components/Shell.jsx';
import { ErrorState, ListState, Panel, RowsSkeleton, StaffHeader, StatusBadge, useLoad } from '../components/staff.jsx';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useAuth } from '../auth.jsx';
import { loadActivity } from '../assessment.js';
import { STATUS_FILTERS, loadQueue, loadResults, loadSubmission, loadSubmissions, saveGrade, validateGrade, quizAnswerText } from '../grading.js';

const when = (t) => (t ? new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '-');
const CRUMBS = [['/manage', 'Overview']];
const QUEUE_CRUMBS = [...CRUMBS, ['/manage/grading', 'Grading queue']];
const textarea = 'w-full rounded-md border border-input bg-card px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50';

function SubmissionTable({ rows, showActivity }) {
  return (
    <Table label="Submissions">
      <TableHeader>
        <TableRow>
          <TableHead scope="col">Student</TableHead>
          {showActivity && <TableHead scope="col">Activity</TableHead>}
          <TableHead scope="col" className="text-right">Attempt</TableHead>
          <TableHead scope="col">Status</TableHead>
          <TableHead scope="col" className="text-right">Score</TableHead>
          <TableHead scope="col">Submitted</TableHead>
          <TableHead scope="col" className="text-right"><span className="sr-only">Action</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.submissionId}>
            <TableCell as="th" scope="row" className="font-medium whitespace-nowrap">{r.studentName ?? `Student ${r.studentId}`}</TableCell>
            {showActivity && <TableCell>{r.activityTitle}</TableCell>}
            <TableCell className="text-right tabular-nums">{r.attemptNo}</TableCell>
            <TableCell><StatusBadge status={r.status} /></TableCell>
            <TableCell className="text-right whitespace-nowrap tabular-nums">{r.score ?? '-'}{r.maxScore != null ? ` / ${r.maxScore}` : ''}</TableCell>
            <TableCell className="whitespace-nowrap text-muted-foreground">{when(r.submittedAt)}</TableCell>
            <TableCell className="text-right">
              <Button asChild variant="outline" size="sm">
                <Link to={`/manage/submissions/${r.submissionId}`} aria-label={`Open submission ${r.submissionId} by ${r.studentName ?? r.studentId}`}>Open</Link>
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** Queue of ungraded submissions (faculty: assigned only; admin: all, read-only). */
export function GradingQueue() {
  const { data, error, reload } = useLoad(loadQueue, 'queue');
  return (
    <Shell title="Grading queue">
      <StaffHeader title="Grading queue" crumbs={CRUMBS}>Submissions waiting for a manual grade, oldest first.</StaffHeader>
      <Panel id="h-queue" title={data ? `Waiting (${data.length})` : 'Waiting'}>
        <ListState data={data} error={error} onRetry={reload} loading="Loading the grading queue" empty="Nothing to grade right now." emptyHint="New submissions that need a manual grade show up here." />
        {data?.length > 0 && <SubmissionTable rows={data} showActivity />}
      </Panel>
    </Shell>
  );
}

/** Submissions of one activity with a status filter. */
export function ActivitySubmissions() {
  const { activityId } = useParams();
  const [filter, setFilter] = useState('all');
  const { data, error, reload } = useLoad(() => loadSubmissions(activityId, filter), `${activityId}/${filter}`);
  const filterControl = (
    <div className="flex items-center gap-2">
      <Label htmlFor="status-filter" className="font-normal text-muted-foreground">Status</Label>
      <Select value={filter} onValueChange={setFilter}>
        <SelectTrigger id="status-filter" size="sm" className="w-32 bg-card"><SelectValue /></SelectTrigger>
        <SelectContent>
          {Object.entries(STATUS_FILTERS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
  return (
    <Shell title="Submissions">
      <StaffHeader title="Submissions" crumbs={QUEUE_CRUMBS}>Every attempt for this activity.</StaffHeader>
      <Panel id="h-sub" title="Submissions" action={filterControl}>
        <ListState data={data} error={error} onRetry={reload} loading="Loading submissions" empty="No submissions match this filter." emptyHint="Try another status." />
        {data?.length > 0 && <SubmissionTable rows={data} />}
      </Panel>
    </Shell>
  );
}

/** Grade view. Admin sees it read-only (the API returns 403 on grade). */
export function GradeSubmission() {
  const { submissionId } = useParams();
  const { data: fetched, error, reload, setData } = useLoad(() => loadSubmission(submissionId), submissionId);
  const refresh = () => loadSubmission(submissionId).then(setData, () => {});
  return (
    <Shell title="Grade">
      <StaffHeader title={`Submission ${submissionId}`} crumbs={QUEUE_CRUMBS}>
        {fetched ? `${fetched.studentName ?? `Student ${fetched.studentId}`} · ${fetched.activityTitle ?? 'Activity'}` : 'Review the work and record a grade.'}
      </StaffHeader>
      {error && <Card className="py-0"><ErrorState error={error} onRetry={reload} /></Card>}
      {!fetched && !error && <Card className="py-0"><RowsSkeleton rows={6} label="Loading submission" /></Card>}
      {fetched && <GradeForm key={fetched.submissionId} row={fetched} onSaved={refresh} />}
    </Shell>
  );
}

function GradeForm({ row, onSaved }) {
  const { user } = useAuth();
  const readOnly = user?.role === 'Administrator';
  const [score, setScore] = useState(row.score ?? '');
  const [feedback, setFeedback] = useState(row.feedback ?? '');
  const [status, setStatus] = useState({ kind: '', text: '' });
  const [saving, setSaving] = useState(false);
  const scoreRef = useRef(null);
  const isQuiz = row.activityType === 'Quiz';
  const quiz = useLoad(() => (isQuiz ? loadActivity(row.activityId) : Promise.resolve(null)), `quiz/${row.submissionId}`);
  const isCode = row.activityType === 'Coding' || row.activityType === 'SQL';
  const tests = useLoad(() => (isCode ? loadResults(row.submissionId) : Promise.resolve([])), `results/${row.submissionId}`);
  const content = isQuiz ? quizAnswerText(row.submittedContent, quiz.data?.questions) : row.submittedContent;

  const submit = async (e) => {
    e.preventDefault();
    const problem = validateGrade(score, row.maxScore, feedback);
    if (problem) { setStatus({ kind: 'error', text: problem }); scoreRef.current?.focus(); return; }
    setSaving(true);
    setStatus({ kind: '', text: '' });
    try {
      await saveGrade(row.submissionId, Number(score), feedback);
      setStatus({ kind: 'saved', text: 'Grade saved.' });
      onSaved();
    } catch (err) {
      setStatus({ kind: 'error', text: err.message });
    } finally { setSaving(false); }
  };

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <Panel id="h-content" title={row.activityTitle ?? 'Submitted work'}>
        <dl className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-border px-5 py-3 text-sm">
          <div><dt className="sr-only">Student</dt><dd className="font-medium">{row.studentName ?? `Student ${row.studentId}`}</dd></div>
          <div className="flex gap-1"><dt className="text-muted-foreground">Attempt</dt><dd className="tabular-nums">{row.attemptNo}</dd></div>
          <div><dt className="sr-only">Status</dt><dd><StatusBadge status={row.status} /></dd></div>
          <div className="flex gap-1"><dt className="text-muted-foreground">Submitted</dt><dd>{when(row.submittedAt)}</dd></div>
          {row.tabSwitches > 0 && <div className="flex gap-1"><dt className="text-muted-foreground">Tab switches on this activity</dt><dd className="tabular-nums">{row.tabSwitches}</dd></div>}
        </dl>
        <pre tabIndex={0} aria-label="Submitted content" className="max-h-[32rem] min-h-48 overflow-auto whitespace-pre-wrap bg-code-bg p-4 font-mono text-[0.8125rem] leading-relaxed text-code-text">{content || 'No content submitted.'}</pre>
        {tests.error && <p role="alert" className="alert m-4">Test results could not be loaded.</p>}
        {tests.data?.length > 0 && (
          <Table label="Test results">
            <TableHeader><TableRow><TableHead>Test</TableHead><TableHead>Result</TableHead><TableHead>Output</TableHead></TableRow></TableHeader>
            <TableBody>
              {tests.data.map((t, i) => (
                <TableRow key={t.testCaseId}>
                  <TableCell>{i + 1}</TableCell>
                  <TableCell>{t.passed ? 'Passed' : 'Failed'}</TableCell>
                  <TableCell><pre className="max-h-32 overflow-auto whitespace-pre-wrap font-mono text-xs">{t.actualOutput}</pre></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>
      <Panel id="h-grade" title="Grade" className="lg:sticky lg:top-20">
        <div className="p-5">
          {readOnly && <p className="alert alert-warning mb-4">Administrators can review submissions but only faculty can grade them.</p>}
          <form onSubmit={submit} noValidate className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="score">Score{row.maxScore != null ? ` (0 to ${row.maxScore})` : ''}</Label>
              <Input id="score" ref={scoreRef} type="number" step="any" min="0" max={row.maxScore ?? undefined} className="bg-card tabular-nums" value={score} onChange={(e) => setScore(e.target.value)} readOnly={readOnly} aria-invalid={status.kind === 'error'} aria-describedby="grade-status" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="feedback">Feedback</Label>
              <textarea id="feedback" rows={6} className={textarea} value={feedback} onChange={(e) => setFeedback(e.target.value)} readOnly={readOnly} />
            </div>
            <p id="grade-status" role="status" aria-live="polite" className={status.kind === 'error' ? 'alert' : status.kind === 'saved' ? 'alert alert-success' : 'sr-only'}>{status.text}</p>
            {!readOnly && <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save grade'}</Button>}
            {status.kind === 'saved' && <Link to="/manage/grading" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">Back to the queue<ArrowRight aria-hidden="true" className="size-4" /></Link>}
          </form>
        </div>
      </Panel>
    </div>
  );
}
