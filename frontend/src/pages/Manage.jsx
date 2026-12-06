import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { loadQueue } from '../grading.js';
import Shell, { PageHeader, Skeleton, btn, card } from '../components/Shell.jsx';

/** Faculty/Admin overview: headline numbers and the subject list linking to activity authoring (SCR-05). */
export default function Manage() {
  const [subjects, setSubjects] = useState(null);
  const [queue, setQueue] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let ignore = false;
    api('GET', '/subjects')
      .then((d) => { if (!ignore) setSubjects(d.subjects); })
      .catch((e) => { if (!ignore) setError(e.message); });
    loadQueue().then((d) => { if (!ignore && Array.isArray(d)) setQueue(d); }).catch(() => {});
    return () => { ignore = true; };
  }, []);
  const topics = subjects?.reduce((n, s) => n + (s.topicCount ?? 0), 0);
  const stats = [
    ['Subjects', subjects?.length],
    ['Topics', topics],
    ['Waiting to grade', queue?.length],
  ];
  return (
    <Shell title="Manage">
      <PageHeader title="Overview" actions={<Link to="/manage/grading" className={btn}>Open grading queue</Link>}>
        Your subjects and the work waiting for you.
      </PageHeader>
      <dl className="mb-8 grid gap-4 sm:grid-cols-3">
        {stats.map(([label, value]) => (
          <div key={label} className={card}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-1 text-3xl font-semibold tabular-nums">{value ?? '-'}</dd>
          </div>
        ))}
      </dl>
      <h2 className="mb-3 text-lg font-semibold">Subjects</h2>
      {error && <p role="alert" className="alert">{error}</p>}
      {!subjects && !error && <Skeleton rows={1} className="h-40" />}
      {subjects?.length === 0 && <p role="status" className="text-muted">No subjects yet.</p>}
      {subjects?.length > 0 && (
        <div className={`${card.replace("p-5", "")} overflow-x-auto`}>
          <table className="w-full text-left text-sm">
            <thead className="bg-sunken text-muted">
              <tr>
                <th scope="col" className="px-5 py-3">Subject</th>
                <th scope="col" className="px-5 py-3">Status</th>
                <th scope="col" className="px-5 py-3 text-right">Topics</th>
              </tr>
            </thead>
            <tbody>
              {subjects.map((s) => (
                <tr key={s.subjectId} className="border-t border-border hover:bg-canvas">
                  <th scope="row" className="px-5 py-3 font-medium"><Link to={`/manage/subjects/${s.subjectId}`} className="text-primary hover:underline">{s.title}</Link></th>
                  <td className="px-5 py-3"><span className="rounded-full bg-sunken px-2.5 py-0.5 text-xs font-medium">{s.status}</span></td>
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
