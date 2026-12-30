import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clampPct, facultyRuleLabel, flaggedStudents, loadBatchAlerts, loadBatchTopics, loadBatches, loadMyProgress, loadMyRecommendations, pctText, recommendationLink, ruleLabel, subjectProgress } from '../src/progress.js';

const reply = (body) => {
  const calls = [];
  globalThis.fetch = async (url) => { calls.push(url); return { ok: true, status: 200, text: async () => JSON.stringify(body) }; };
  return calls;
};

test('ruleLabel maps known codes and falls back for unknown', () => {
  assert.equal(ruleLabel('LOW_SCORE'), 'Revisit this topic');
  assert.equal(ruleLabel('INACTIVE'), 'Time to get back to learning');
  assert.equal(ruleLabel('FOCUS_LOSS'), 'Stay focused on this activity');
  assert.equal(ruleLabel('NEW_RULE'), 'Suggestion');
});

test('recommendationLink prefers the activity, else the topic activities', () => {
  assert.equal(recommendationLink({ topicId: 3, activityId: 9 }), '/learn/activities/9');
  assert.equal(recommendationLink({ topicId: 3, activityId: null }), '/learn/topics/3/activities');
});

test('pctText and clampPct handle null, range and rounding', () => {
  assert.equal(pctText(null), 'No submissions yet');
  assert.equal(pctText(66.666), '66.7%');
  assert.equal(pctText(0), '0.0%');
  assert.equal(clampPct(null), 0);
  assert.equal(clampPct(140), 100);
  assert.equal(clampPct(-5), 0);
});

test('loaders hit the documented endpoints', async () => {
  let calls = reply([]);
  await loadMyProgress(); await loadMyRecommendations();
  assert.deepEqual(calls, ['/api/v1/progress/me', '/api/v1/recommendations/me']);
  calls = reply({ batches: [{ batchId: 1 }] });
  assert.deepEqual(await loadBatches(), [{ batchId: 1 }]);
  calls = reply([]);
  await loadBatchTopics(7);
  assert.equal(calls[0], '/api/v1/analytics/batches/7/topics');
});

test('overallPct averages graded topics and ignores null/invalid scores', async () => {
  const { overallPct } = await import('../src/progress.js');
  assert.equal(overallPct([{ aggregateScorePct: 50 }, { aggregateScorePct: 100 }, { aggregateScorePct: null }]), 75);
  assert.equal(overallPct([{ aggregateScorePct: null }]), null);
  assert.equal(overallPct([]), null);
  assert.equal(overallPct(null), null);
});

test('topRecommendations caps at 3 and tolerates non-arrays', async () => {
  const { topRecommendations } = await import('../src/progress.js');
  assert.equal(topRecommendations([1, 2, 3, 4, 5]).length, 3);
  assert.deepEqual(topRecommendations(undefined), []);
});

import { weakTopics } from '../src/progress.js';
test('weakTopics keeps scored topics under the threshold, weakest first', () => {
  const rows = [{ topicId: 1, avgScorePct: 45 }, { topicId: 2, avgScorePct: null }, { topicId: 3, avgScorePct: 20 }, { topicId: 4, avgScorePct: 90 }];
  assert.deepEqual(weakTopics(rows).map((r) => r.topicId), [3, 1]);
  assert.deepEqual(weakTopics(null), []);
});

test('faculty alerts: loader endpoint, labels, flattening', async () => {
  const calls = reply([]);
  await loadBatchAlerts(7);
  assert.equal(calls[0], '/api/v1/analytics/batches/7/alerts');
  assert.equal(facultyRuleLabel('FOCUS_LOSS'), 'Tab switching');
  assert.equal(facultyRuleLabel('X'), 'Flagged');
  const rows = flaggedStudents([{ batchName: 'A', alerts: [{ studentId: 1, rule: 'INACTIVE' }] }, { batchName: 'B', alerts: null }]);
  assert.deepEqual(rows, [{ studentId: 1, rule: 'INACTIVE', batchName: 'A' }]);
});

test('subjectProgress counts graded topics and averages them per subject', () => {
  const rows = [{ subjectId: 1, aggregateScorePct: 60 }, { subjectId: '1', aggregateScorePct: 80 }, { subjectId: 1, aggregateScorePct: null }, { subjectId: 2, aggregateScorePct: 10 }];
  assert.deepEqual(subjectProgress(rows, 1), { graded: 2, pct: 70 });
  assert.deepEqual(subjectProgress(null, 1), { graded: 0, pct: null });
});

test('a failed progress load (false) does not crash the course pages', () => {
  assert.deepEqual(subjectProgress(false, 1), { graded: 0, pct: null });
});
