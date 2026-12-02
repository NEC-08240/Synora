import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Shell, { card } from '../components/Shell.jsx';
import { loadActivities } from '../assessment.js';

/** SCR-04 Assessments: published activities of one topic (docs/design/mockups/scr-04-assessment.html). */
export default function Activities() {
  const { topicId } = useParams();
  return <ActivityList key={topicId} topicId={topicId} />;
}

function ActivityList({ topicId }) {
  const [activities, setActivities] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    loadActivities(topicId)
      .then((a) => { if (!ignore) setActivities(a); })
      .catch((e) => { if (!ignore) setError(e.status === 404 ? 'This topic is not available.' : e.message); });
    return () => { ignore = true; };
  }, [topicId]);

  return (
    <Shell title="Assessments">
      <h1 className="text-3xl font-semibold">Assessments</h1>
      <p className="mb-6 text-muted">Your quizzes and coding tasks for this topic.</p>
      <p className="mb-4"><Link to="/learn" className="text-sm text-primary hover:underline">Back to the hub</Link></p>
      {error && <p role="alert" className="alert">{error}</p>}
      {!activities && !error && <p role="status" className="text-muted">Loading activities…</p>}
      {activities?.length === 0 && <p className="text-muted">No activities are published for this topic yet.</p>}
      {activities?.length > 0 && (
        <section aria-labelledby="h-act" className={`${card} overflow-x-auto`}>
          <h2 id="h-act" className="sr-only">Activities</h2>
          <table className="w-full text-left text-sm">
            <thead className="text-muted">
              <tr><th scope="col" className="py-2 pr-4">Activity</th><th scope="col" className="py-2 pr-4">Type</th><th scope="col" className="py-2 pr-4">Max score</th><th scope="col" className="py-2">Action</th></tr>
            </thead>
            <tbody>
              {activities.map((a) => (
                <tr key={a.activityId} className="border-t border-border">
                  <th scope="row" className="py-3 pr-4 font-medium">{a.title}</th>
                  <td className="py-3 pr-4">{a.activityType}</td>
                  <td className="py-3 pr-4">{a.isGraded ? a.maxScore : 'Not graded'}</td>
                  <td className="py-3"><Link to={`/learn/activities/${a.activityId}`} aria-label={`Open ${a.title}`} className="text-primary hover:underline">Open</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </Shell>
  );
}
