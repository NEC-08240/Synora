import { ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { loadQueue } from '../grading.js';
import { facultyRuleLabel, flaggedStudents, loadBatchAlerts, loadBatchTopics, loadBatches, pctText, weakTopics } from '../progress.js';
import Shell, { PageHeader, Skeleton, btn, card } from '../components/Shell.jsx';

const MAX_BATCHES = 8; // analytics is one request per batch; keep the landing page light
const QUEUE_PREVIEW = 4;
const subtle = 'text-sm text-muted-foreground';

/** Batches this user can see plus each one's topic analytics. Faculty analytics 404s for batches they are not assigned to, so those are dropped. */
async function loadOverview(isAdmin) {
  const active = (await loadBatches()).filter((b) => b.status !== 'Archived');
  const batches = active.slice(0, MAX_BATCHES);
  const [settled, alertsSettled] = await Promise.all([
    Promise.allSettled(batches.map((b) => loadBatchTopics(b.batchId))),
    Promise.allSettled(batches.map((b) => loadBatchAlerts(b.batchId))),
  ]);
  // 403/404 mean "not yours"; anything else is a real failure and must not read as an empty list.
  const failed = [...settled, ...alertsSettled].find((r) => r.status === 'rejected' && r.reason?.status !== 403 && r.reason?.status !== 404);
  if (failed) throw failed.reason;
  const rows = batches
    .map((batch, i) => ({
      batch,
      topics: settled[i].status === 'fulfilled' ? settled[i].value : null,
      alerts: alertsSettled[i].status === 'fulfilled' ? alertsSettled[i].value : [],
    }))
    .filter((r) => isAdmin || r.topics);
  rows.hidden = active.length - batches.length;
  return rows;
}

const RULE_TONE = { LOW_SCORE: 'bg-destructive-soft text-destructive', INACTIVE: 'bg-mari-soft text-mari-ink' };
const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
const greeting = (h) => (h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening');

/** Stat strip from loaded data only; a tile hides until its number is known. */
function Stats({ items }) {
  const shown = items.filter(([, n]) => typeof n === 'number');
  if (!shown.length) return null;
  return (
    <dl className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-border bg-border shadow-[var(--shadow-card)] sm:grid-cols-4">
      {shown.map(([label, n, hot]) => (
        <div key={label} className="bg-card px-5 py-4">
          <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
          <dd className={`mt-1 font-display text-3xl font-semibold tabular-nums ${hot && n > 0 ? 'text-primary' : ''}`}>{n}</dd>
        </div>
      ))}
    </dl>
  );
}

function Card({ id, title, children, action }) {
  return (
    <section aria-labelledby={id} className={card}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id={id} className="text-lg">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

// Admin can read the queue but only faculty can grade, so the wording differs.

function ToGrade({ queue, action }) {
  if (queue === false) return <p role="alert" className="alert">Could not load the grading queue. Reload the page to try again.</p>;
  if (!queue) return <Skeleton rows={1} className="h-24" />;
  if (queue.length === 0) return <p role="status" className="text-muted-foreground">Nothing waiting. All caught up.</p>;
  return (
    <>
      <ul className="divide-y divide-border">
        {queue.slice(0, QUEUE_PREVIEW).map((q) => (
          <li key={q.submissionId} className="flex items-center gap-3 py-2.5 text-sm">
            <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">{initials(q.studentName)}</span>
            <span className="min-w-0 flex-1"><span className="block truncate font-medium">{q.studentName}</span><span className="block truncate text-xs text-muted-foreground">{q.activityTitle}</span></span>
            <Link to={`/manage/submissions/${q.submissionId}`} className="inline-flex h-8 shrink-0 items-center rounded-md border border-border bg-card px-3 text-sm font-medium hover:bg-muted">{action}<span className="sr-only"> {q.studentName}, {q.activityTitle}</span></Link>
          </li>
        ))}
      </ul>
    </>
  );
}

function Attention({ rows }) {
  const [showAll, setShowAll] = useState(false);
  if (rows === false) return <p role="alert" className="alert">Could not load your batches. Reload the page to try again.</p>;
  if (!rows) return <Skeleton rows={1} className="h-24" />;
  const flagged = flaggedStudents(rows.map(({ batch, alerts }) => ({ batchName: batch.name, alerts })));
  const weak = weakTopics(rows.flatMap(({ batch, topics }) => (topics ?? []).map((t) => ({ ...t, batchName: batch.name }))));
  return (
    <>
      {flagged.length > 0 && (
        <ul className="divide-y divide-border">
          {(showAll ? flagged : flagged.slice(0, 5)).map((a) => (
            <li key={`${a.studentId}-${a.rule}-${a.batchName}`} className="py-2 text-sm">
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span><span className="font-medium">{a.studentName}</span><span className="text-muted-foreground"> · {a.batchName}</span></span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${RULE_TONE[a.rule] ?? 'bg-muted text-foreground'}`}>{facultyRuleLabel(a.rule)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {flagged.length > 5 && (
        <button type="button" className="mt-2 text-sm underline" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Show fewer' : `Show all ${flagged.length} alerts`}
        </button>
      )}
      {flagged.length === 0 && weak.length === 0 && <p role="status" className="text-muted-foreground">No student or topic needs attention yet.</p>}
      {flagged.length === 0 && weak.length > 0 && (
          <ul className="divide-y divide-border">
            {weak.slice(0, 5).map((t) => (
              <li key={`${t.batchName}-${t.topicId}`} className="py-2 text-sm">
                <span className="font-medium">{t.topicTitle}</span>
                <span className="text-muted-foreground"> · {t.batchName} · </span>
                <span className="font-medium tabular-nums">{pctText(t.avgScorePct)}</span>
              </li>
            ))}
          </ul>
      )}
      <p className={`mt-3 ${subtle}`}>{flagged.length > 0 ? 'Students flagged for low score, inactivity or tab switching.' : 'No students flagged. Showing weak topics by batch.'}</p>
    </>
  );
}

function Batches({ rows }) {
  if (rows === false) return <p role="alert" className="alert">Could not load your batches. Reload the page to try again.</p>;
  if (!rows) return <Skeleton rows={1} className="h-24" />;
  if (rows.length === 0) return <p role="status" className="text-muted-foreground">No batches assigned to you yet.</p>;
  return (
    <>
    <ul className="divide-y divide-border">
      {rows.map(({ batch, topics }) => {
        const scored = (topics ?? []).filter((t) => typeof t.avgScorePct === 'number');
        const subjects = new Set((topics ?? []).map((t) => t.subjectTitle));
        const avg = scored.length ? scored.reduce((a, t) => a + t.avgScorePct, 0) / scored.length : null;
        return (
          <li key={batch.batchId} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2 text-sm">
            <span className="font-medium">{batch.name}</span>
            <span className="text-muted-foreground">{batch.studentCount ?? 0} {batch.studentCount === 1 ? 'student' : 'students'} · {subjects.size} {subjects.size === 1 ? "subject" : "subjects"} · avg {pctText(avg, 'none yet')}</span>
          </li>
        );
      })}
    </ul>
    {rows.hidden > 0 && <p className={`mt-2 ${subtle}`}>Showing the first {rows.length} batches; {rows.hidden} more are not shown here.</p>}
    </>
  );
}

/** Admin: add a subject, or pick one to rename, archive or restore. */
function SubjectForm({ subjects, onSaved }) {
  const [id, setId] = useState('');
  const [title, setTitle] = useState('');
  const [msg, setMsg] = useState({ status: '', error: '' });
  const picked = subjects?.find((s) => String(s.subjectId) === id);
  async function toggleArchive() {
    const status = picked.status === 'Active' ? 'Archived' : 'Active';
    if (status === 'Archived' && !window.confirm(`Archive ${picked.title}? Students stop seeing it and cannot submit. Records are kept.`)) return;
    try {
      await api('PATCH', `/subjects/${id}`, { status });
      onSaved((await api('GET', '/subjects')).subjects);
      setMsg({ status: status === 'Archived' ? 'Subject archived.' : 'Subject restored.', error: '' });
    } catch (err) {
      setMsg({ status: '', error: err.message });
    }
  }
  async function submit(e) {
    e.preventDefault();
    if (!title.trim()) { setMsg({ status: '', error: 'Enter a subject title.' }); return; }
    try {
      await api(id ? 'PATCH' : 'POST', id ? `/subjects/${id}` : '/subjects', { title: title.trim() });
      onSaved((await api('GET', '/subjects')).subjects);
      setMsg({ status: id ? 'Subject renamed.' : 'Subject added. Assign a faculty member to it under Assignments.', error: '' });
      setId('');
      setTitle('');
    } catch (err) {
      setMsg({ status: '', error: err.message });
    }
  }
  return (
    <form onSubmit={submit} className="mb-4 flex flex-wrap items-end gap-3">
      <label className="grid gap-1 text-sm">Action
        <select value={id} onChange={(e) => { setId(e.target.value); setTitle(subjects?.find((s) => String(s.subjectId) === e.target.value)?.title ?? ''); }} className="h-9 rounded-md border border-border bg-card px-2">
          <option value="">New subject</option>
          {subjects?.map((s) => <option key={s.subjectId} value={s.subjectId}>Edit {s.title}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm">Title
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} className="h-9 rounded-md border border-border bg-card px-2" />
      </label>
      <button type="submit" className={btn}>{id ? 'Rename' : 'Add subject'}</button>
      {picked && <button type="button" onClick={toggleArchive} className={btn}>{picked.status === 'Active' ? 'Archive' : 'Restore'}</button>}
      {id && <p className={subtle}>The practice editor language follows the title (C, C++, DBMS/SQL).</p>}
      <p role="status" aria-live="polite" className={msg.status ? 'w-full text-sm' : 'sr-only'}>{msg.status}</p>
      {msg.error && <p role="alert" className="alert w-full">{msg.error}</p>}
    </form>
  );
}

/** Faculty/Admin landing: grading queue, weak topics, batches, quick links, then the subject list (SCR-05). */
export default function Manage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'Administrator';
  // Skip honorifics such as "Dr." so the greeting uses the given name.
  const firstName = user?.name?.split(/\s+/).find((w) => w && !w.endsWith('.')) ?? '';
  const [today] = useState(() => new Date());
  const [subjects, setSubjects] = useState(null);
  const [queue, setQueue] = useState(null);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let ignore = false;
    api('GET', '/subjects')
      .then((d) => { if (!ignore) setSubjects(d.subjects); })
      .catch((e) => { if (!ignore) setError(e.message); });
    loadQueue().then((d) => { if (!ignore) setQueue(Array.isArray(d) ? d : []); }).catch(() => { if (!ignore) setQueue(false); });
    loadOverview(isAdmin).then((r) => { if (!ignore) setRows(r); }).catch(() => { if (!ignore) setRows(false); });
    return () => { ignore = true; };
  }, [isAdmin]);
  return (
    <Shell title="Manage">
      <PageHeader title={`${greeting(today.getHours())}${firstName ? `, ${firstName}` : ''}`} actions={<Link to="/manage/grading" className={btn}>Open grading queue<ArrowRight aria-hidden="true" /></Link>}>
        Overview · {today.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
      </PageHeader>
      <Stats items={[
        [isAdmin ? 'Awaiting grading' : 'To grade', queue?.length, true],
        ['Students flagged', rows && new Set(rows.flatMap((r) => r.alerts.map((a) => a.studentId))).size],
        ['Batches', rows?.length],
        ['Subjects', subjects?.length],
      ]} />
      <div className="mb-8 grid gap-4 lg:grid-cols-2">
        <Card id="h-grade" title={isAdmin ? 'Awaiting grading' : 'To grade'} action={<Link to="/manage/grading" className="text-sm font-medium text-primary hover:underline">View all</Link>}><ToGrade queue={queue} action={isAdmin ? 'View' : 'Grade'} /></Card>
        <Card id="h-attn" title="Needs attention" action={<Link to="/manage/analytics" className="text-sm font-medium text-primary hover:underline">Analytics</Link>}><Attention rows={rows} /></Card>
        <Card id="h-batches" title="Your batches"><Batches rows={rows} /></Card>
        <Card id="h-links" title="Quick links">
          <ul className="grid gap-2 text-sm font-medium text-primary">
            <li><Link to="/manage/grading" className="hover:underline">Grading queue</Link></li>
            <li><Link to="/manage/analytics" className="hover:underline">Batch analytics</Link></li>
            {isAdmin && <li><Link to="/manage/platform" className="hover:underline">Platform usage and health</Link></li>}
            {isAdmin && <li><Link to="/manage/users" className="hover:underline">Users</Link></li>}
            {isAdmin && <li><Link to="/manage/batches" className="hover:underline">Batches</Link></li>}
          </ul>
        </Card>
      </div>
      <h2 className="mb-3 text-lg">Subjects</h2>
      {isAdmin && <SubjectForm subjects={subjects} onSaved={setSubjects} />}
      {error && <p role="alert" className="alert">{error}</p>}
      {!subjects && !error && <Skeleton rows={1} className="h-40" />}
      {subjects?.length === 0 && <p role="status" className="text-muted-foreground">No subjects yet.</p>}
      {subjects?.length > 0 && (
        <div className={`${card.replace('p-5', 'p-0')} overflow-x-auto`}>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border">
              <tr>
                <th scope="col" className="px-5 py-3">Subject</th>
                <th scope="col" className="px-5 py-3">Status</th>
                <th scope="col" className="px-5 py-3 text-right">Topics</th>
              </tr>
            </thead>
            <tbody>
              {subjects.map((s) => (
                <tr key={s.subjectId} className="border-t border-border">
                  <th scope="row" className="px-5 py-3 font-medium"><Link to={`/manage/subjects/${s.subjectId}`} className="text-primary hover:underline">{s.title}</Link></th>
                  <td className="px-5 py-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${s.status === 'Active' ? 'bg-primary-soft text-primary-ink' : 'bg-muted text-foreground'}`}>{s.status}</span></td>
                  <td className="px-5 py-3 text-right tabular-nums">{s.topicCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Shell>
  );
}
