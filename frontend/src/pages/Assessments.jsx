import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Shell, { PageHeader, Skeleton, card } from '../components/Shell.jsx';
import { api } from '../api.js';
import { loadSubjects } from '../courses.js';
import { loadMyProgress, pctText } from '../progress.js';

/** SCR-04 entry: every topic's assessments, grouped by course, with the topic score when graded. */
export default function Assessments() {
  const [courses, setCourses] = useState(null);
  const [error, setError] = useState('');
  const [scores, setScores] = useState({});
  useEffect(() => {
    let ignore = false;
    loadMyProgress().then((rows) => { if (!ignore) setScores(Object.fromEntries((rows ?? []).map((r) => [String(r.topicId), r.aggregateScorePct]))); }).catch(() => setScores(null));
    loadSubjects()
      .then((subjects) => Promise.all(subjects.map(async (s) => ({ ...s, topics: (await api('GET', `/subjects/${encodeURIComponent(s.subjectId)}/topics`)).topics }))))
      .then((c) => { if (!ignore) setCourses(c); })
      .catch((e) => { if (!ignore) setError(e.message); });
    return () => { ignore = true; };
  }, []);

  return (
    <Shell title="Assessments">
      <PageHeader title="Assessments">Quizzes and coding tasks for each topic. Scores show once your work is graded.</PageHeader>
      {error && <p role="alert" className="alert">{error}</p>}
      {!courses && !error && <Skeleton rows={2} />}
      {courses?.length === 0 && <p className="text-muted-foreground">No subjects are assigned to your batch yet.</p>}
      <div className="space-y-6">
        {courses?.map((c) => (
          <section key={c.subjectId} aria-labelledby={`h-c${c.subjectId}`} className={`${card} p-0`}>
            <h2 id={`h-c${c.subjectId}`} className="border-b border-border px-5 py-4 text-lg">{c.title}</h2>
            {c.topics.length === 0 && <p className="px-5 py-4 text-sm text-muted-foreground">No topics yet.</p>}
            <ul className="divide-y divide-border">
              {c.topics.map((t) => (
                <li key={t.topicId}>
                  <Link to={`/learn/topics/${t.topicId}/activities`} className="flex items-center gap-4 px-5 py-3 hover:bg-muted">
                    <span className="min-w-0 flex-1 font-medium">{t.title}</span>
                    <span className="text-sm tabular-nums text-muted-foreground">{scores ? pctText(scores[String(t.topicId)], 'Not graded') : 'Score unavailable'}</span>
                    <ArrowRight aria-hidden="true" className="size-4 text-primary" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Shell>
  );
}
