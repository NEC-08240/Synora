import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clampPct, loadBatchTopics, loadBatches, loadMyProgress, loadMyRecommendations, pctText, recommendationLink, ruleLabel } from '../src/progress.js';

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
