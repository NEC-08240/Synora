import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Shell, { card } from '../components/Shell.jsx';
import Bar from '../components/Bar.jsx';
import { loadMyProgress, loadMyRecommendations, pctText, recommendationLink, ruleLabel } from '../progress.js';

/** Runs a loader once; returns { data, error } (data null while loading). */
function useOnce(load) {
  const [state, setState] = useState({ data: null, error: '' });
  useEffect(() => {
    let ignore = false;
    load().then((data) => { if (!ignore) setState({ data, error: '' }); }).catch((e) => { if (!ignore) setState({ data: null, error: e.message }); });
    return () => { ignore = true; };
  }, []); // eslint-disable-line -- load is a stable module function
  return state;
}

function Section({ id, title, state, empty, children }) {
  const { data, error } = state;
  return (
    <section aria-labelledby={id} className="mb-8">
      <h2 id={id} className="mb-3 text-lg font-semibold">{title}</h2>
      {error && <p role="alert" className="alert">{error}</p>}
      {!data && !error && <p role="status" className="text-muted">Loading…</p>}
      {data?.length === 0 && <p role="status" className="text-muted">{empty}</p>}
      {data?.length > 0 && children(data)}
    </section>
  );
}

/** Student "My progress": per-topic score bars and rule-based recommendations. */
export default function Progress() {
  const progress = useOnce(loadMyProgress);
  const recs = useOnce(loadMyRecommendations);
  return (
    <Shell title="My progress">
      <h1 className="mb-1 text-2xl font-semibold">My progress</h1>
      <p className="mb-6"><Link to="/learn" className="text-primary hover:underline">Back to Learning Hub</Link></p>
      <Section id="h-topics" title="Topic scores" state={progress} empty="No graded work yet. Complete an assessment to see your progress.">
        {(rows) => (
          <ul className={`${card} space-y-4`}>
            {rows.map((r) => (
              <li key={r.topicId}>
                <div className="mb-1 flex justify-between gap-4 text-sm">
                  <span className="font-medium">{r.topicTitle}</span>
                  <span>{pctText(r.aggregateScorePct)}</span>
                </div>
                <Bar value={r.aggregateScorePct} label={`${r.topicTitle}: ${pctText(r.aggregateScorePct)}`} />
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section id="h-recs" title="Recommendations" state={recs} empty="No recommendations right now. Keep going!">
        {(rows) => (
          <ul className="space-y-3">
            {rows.map((r) => (
              <li key={r.recommendationId} className={card}>
                <p className="font-semibold">{ruleLabel(r.ruleCode)}: {r.topicTitle}</p>
                <p className="text-sm text-muted">{r.reason}</p>
                <Link to={recommendationLink(r)} className="mt-2 inline-block text-sm text-primary hover:underline">
                  {r.activityId != null ? 'Open activity' : 'Go to topic activities'}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </Shell>
  );
}
