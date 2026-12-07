import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Shell from '../components/Shell.jsx';
import Bar from '../components/Bar.jsx';
import { ListState, Panel, StaffHeader, StatusBadge, useLoad } from '../components/staff.jsx';
import { loadMyProgress, loadMyRecommendations, pctText, recommendationLink, ruleLabel } from '../progress.js';

const CRUMBS = [['/learn', 'Dashboard']];

/** Student "My progress": per-topic score bars and rule-based recommendations. */
export default function Progress() {
  const progress = useLoad(loadMyProgress, 'progress');
  const recs = useLoad(loadMyRecommendations, 'recs');
  return (
    <Shell title="My progress">
      <StaffHeader title="My progress" crumbs={CRUMBS}>Your score per topic and what to work on next.</StaffHeader>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <Panel id="h-topics" title="Topic scores">
          <ListState data={progress.data} error={progress.error} onRetry={progress.reload} loading="Loading topic scores" empty="No graded work yet." emptyHint="Finish an assessment and your progress will show here." />
          {progress.data?.length > 0 && (
            <ul className="divide-y divide-border">
              {progress.data.map((r) => (
                <li key={r.topicId} className="px-5 py-3">
                  <div className="mb-1.5 flex justify-between gap-4 text-sm">
                    <span className="font-medium">{r.topicTitle}</span>
                    <span className="tabular-nums text-muted-foreground">{pctText(r.aggregateScorePct)}</span>
                  </div>
                  <Bar value={r.aggregateScorePct} label={`${r.topicTitle}: ${pctText(r.aggregateScorePct)}`} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel id="h-recs" title="Recommendations">
          <ListState data={recs.data} error={recs.error} onRetry={recs.reload} loading="Loading recommendations" empty="No recommendations yet." emptyHint="They appear after you finish an assessment." />
          {recs.data?.length > 0 && (
            <ul className="divide-y divide-border">
              {recs.data.map((r) => (
                <li key={r.recommendationId} className="grid gap-1 px-5 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={ruleLabel(r.ruleCode)} tone="warn" />
                    <p className="font-medium">{r.topicTitle}</p>
                  </div>
                  <p className="text-sm text-muted-foreground">{r.reason}</p>
                  <Link to={recommendationLink(r)} className="inline-flex w-fit items-center gap-1 text-sm font-medium text-primary hover:underline">
                    {r.activityId != null ? 'Open activity' : 'Go to topic activities'}<ArrowRight aria-hidden="true" className="size-4" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </Shell>
  );
}
