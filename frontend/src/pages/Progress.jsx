import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Shell, { PageHeader, card } from '../components/Shell.jsx';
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
      {!data && !error && <p role="status" className="text-muted-foreground">Loading…</p>}
      {data?.length === 0 && <p role="status" className="text-muted-foreground">{empty}</p>}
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
      <PageHeader title="My progress" back={['/learn', 'Back to dashboard']} />
      <Section id="h-topics" title="Topic scores" state={progress} empty="No graded work yet. Finish an assessment and your progress will show here.">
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
      <Section id="h-recs" title="Recommendations" state={recs} empty="No recommendations yet. They appear after you finish an assessment.">
        {(rows) => (
          <ul className="space-y-3">
            {rows.map((r) => (
              <li key={r.recommendationId} className={card}>
                <p className="font-semibold">{ruleLabel(r.ruleCode)}: {r.topicTitle}</p>
                <p className="text-sm text-muted-foreground">{r.reason}</p>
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
