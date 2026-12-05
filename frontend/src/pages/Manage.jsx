import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import Shell, { card } from '../components/Shell.jsx';

/** Faculty/Admin landing: subject list linking to activity authoring (SCR-05). */
export default function Manage() {
  const { user } = useAuth();
  const [subjects, setSubjects] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let ignore = false;
    api('GET', '/subjects')
      .then((d) => { if (!ignore) setSubjects(d.subjects); })
      .catch((e) => { if (!ignore) setError(e.message); });
    return () => { ignore = true; };
  }, []);
  return (
    <Shell title="Manage">
      <h1 className="mb-6 text-2xl font-semibold">Subjects</h1>
      <p className="mb-4"><Link to="/manage/grading" className="text-primary hover:underline">Grading queue</Link> · <Link to="/manage/analytics" className="text-primary hover:underline">Analytics</Link>
        {user?.role === 'Administrator' && <> · <Link to="/manage/users" className="text-primary hover:underline">Users</Link> · <Link to="/manage/batches" className="text-primary hover:underline">Batches</Link> · <Link to="/manage/assignments" className="text-primary hover:underline">Assignments</Link></>}</p>
      {error && <p role="alert" className="alert">{error}</p>}
      {!subjects && !error && <p role="status" className="text-muted">Loading subjects…</p>}
      {subjects?.length === 0 && <p role="status" className="text-muted">No subjects yet.</p>}
      <div className="grid gap-4 md:grid-cols-3">
        {subjects?.map((s) => (
          <div key={s.subjectId} className={card}>
            <h2 className="font-semibold"><Link to={`/manage/subjects/${s.subjectId}`} className="text-primary hover:underline">{s.title}</Link></h2>
            <p className="text-sm text-muted">{s.status} · {s.topicCount} topics</p>
          </div>
        ))}
      </div>
    </Shell>
  );
}
