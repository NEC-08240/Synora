import { api } from './api.js';

// Plain-language labels for Module 5 rule codes (docs/adr/0006-module5-rule-definitions.md).
const RULE_LABELS = {
  LOW_SCORE: 'Revisit this topic',
  INACTIVE: 'Time to get back to learning',
  FOCUS_LOSS: 'Stay focused on this activity',
};
export const ruleLabel = (code) => RULE_LABELS[code] ?? 'Suggestion';

/** Where a recommendation links to: the activity when given, else the topic's activities. */
export const recommendationLink = (r) => (r.activityId != null ? `/learn/activities/${r.activityId}` : `/learn/topics/${r.topicId}/activities`);

/** Bar width 0..100 from a nullable percent; text is always shown beside the bar. */
export const clampPct = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 0);
export const pctText = (v, none = 'No submissions yet') => (typeof v === 'number' ? `${v.toFixed(1)}%` : none);

export const loadMyProgress = () => api('GET', '/progress/me');
export const loadMyRecommendations = () => api('GET', '/recommendations/me');
export const loadBatches = async () => (await api('GET', '/batches')).batches;
export const loadBatchTopics = (batchId) => api('GET', `/analytics/batches/${encodeURIComponent(batchId)}/topics`);
export const loadBatchStudents = (batchId) => api('GET', `/analytics/batches/${encodeURIComponent(batchId)}/students`);
export const loadBatchAlerts = (batchId) => api('GET', `/analytics/batches/${encodeURIComponent(batchId)}/alerts`);

const FACULTY_RULE_LABELS = { LOW_SCORE: 'Low score', INACTIVE: 'Inactive', FOCUS_LOSS: 'Tab switching' };
export const facultyRuleLabel = (code) => FACULTY_RULE_LABELS[code] ?? 'Flagged';
/** Flatten per-batch alerts ({ batchName, alerts }) into list rows, keeping the API order. */
export const flaggedStudents = (groups) =>
  (groups ?? []).flatMap(({ batchName, alerts }) => (alerts ?? []).map((a) => ({ ...a, batchName })));

/** Mean of the topic scores that exist; null when nothing is graded yet. */
export const overallPct = (rows) => {
  const scores = (rows || []).map((r) => r.aggregateScorePct).filter((v) => typeof v === 'number' && Number.isFinite(v));
  return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
};
/** Graded topics and their mean for one subject, for the hub course cards. String/number ids compare loosely. */
export const subjectProgress = (rows, subjectId) => {
  const mine = (rows || []).filter((r) => String(r.subjectId) === String(subjectId));
  return { graded: mine.filter((r) => typeof r.aggregateScorePct === 'number').length, pct: overallPct(mine) };
};
export const topRecommendations = (rows, n = 3) => (Array.isArray(rows) ? rows.slice(0, n) : []);

export const WEAK_TOPIC_PCT = 50;
/** Topics with graded work averaging below the threshold, weakest first. Rows: { batch, ...topic } from the batch analytics API. */
export const weakTopics = (rows, threshold = WEAK_TOPIC_PCT) =>
  (rows ?? []).filter((r) => typeof r.avgScorePct === 'number' && r.avgScorePct < threshold).sort((a, b) => a.avgScorePct - b.avgScorePct);
