/*
 * Module 5 rules as pure functions (ADR 0006). No database, no clock, no config: thresholds and `now` are arguments.
 */
const DAY_MS = 86_400_000;

/**
 * FR5.2: percent for one topic. `attempts` = [{ activityId, score, maxScore }] (graded only).
 * Best attempt per activity as a percent of MaxScore, then the plain mean. null when nothing is gradable.
 */
export function aggregateScorePct(attempts) {
  const best = new Map();
  for (const { activityId, score, maxScore } of attempts) {
    if (!(maxScore > 0) || score == null) continue;
    best.set(activityId, Math.max(best.get(activityId) ?? 0, Number(score) / Number(maxScore)));
  }
  if (best.size === 0) return null;
  const mean = [...best.values()].reduce((a, b) => a + b, 0) / best.size;
  return Math.round(Math.min(mean, 1) * 10000) / 100;
}

/**
 * FR5.3/FR5.4: which recommendations to create. Returns [{ ruleCode, topicId, activityId, reason }].
 * input: {
 *   topics:      [{ topicId, title, pct }]                     R1 (pct null = no graded work, never weak)
 *   lastEvent:   { at: Date, topicId: number|null } | null     R2 (null = never active, rule skipped)
 *   tabSwitches: [{ activityId, topicId, title, count }]       R3
 *   recent:      [{ ruleCode, topicId, createdAt: Date }]      existing rows, for dedupe
 *   now: Date }
 * t: { lowScorePct, inactiveDays, tabSwitchLimit, dedupeDays }
 */
export function evaluateRules({ topics = [], lastEvent = null, tabSwitches = [], recent = [], now }, t) {
  const out = [];
  for (const { topicId, title, pct } of topics) {
    if (pct != null && pct < t.lowScorePct) {
      out.push({ ruleCode: 'LOW_SCORE', topicId, activityId: null, reason: `Your score in "${title}" is ${pct}%, below the ${t.lowScorePct}% target. Practise this topic again.` });
    }
  }
  if (lastEvent?.topicId != null && now - lastEvent.at >= t.inactiveDays * DAY_MS) {
    const topic = topics.find((x) => x.topicId === lastEvent.topicId);
    out.push({ ruleCode: 'INACTIVE', topicId: lastEvent.topicId, activityId: null, reason: `No learning activity for ${t.inactiveDays} days or more. Pick up where you left off${topic ? ` in "${topic.title}"` : ''}.` });
  }
  for (const { activityId, topicId, title, count } of tabSwitches) {
    if (count > t.tabSwitchLimit) {
      out.push({ ruleCode: 'FOCUS_LOSS', topicId, activityId, reason: `You left the page ${count} times during an activity in "${title}". Try it again without switching tabs.` });
    }
  }
  const seen = new Set(recent.filter((r) => now - r.createdAt < t.dedupeDays * DAY_MS).map((r) => `${r.ruleCode}:${r.topicId}`));
  return out.filter((r) => {
    const key = `${r.ruleCode}:${r.topicId}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
