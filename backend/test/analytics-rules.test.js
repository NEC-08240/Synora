import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aggregateScorePct, evaluateRules } from '../src/analytics/rules.js';

const T = { lowScorePct: 50, inactiveDays: 7, tabSwitchLimit: 10, dedupeDays: 7 };
const now = new Date('2026-12-04T12:00:00Z');
const daysAgo = (d) => new Date(now - d * 86_400_000);

test('aggregateScorePct: best attempt per activity, then mean of percents', () => {
  const pct = aggregateScorePct([
    { activityId: 1, score: 4, maxScore: 10 },
    { activityId: 1, score: 8, maxScore: 10 }, // best for activity 1 = 80%
    { activityId: 2, score: 5, maxScore: 20 }, // 25%
  ]);
  assert.equal(pct, 52.5);
});

test('aggregateScorePct: two submissions of one activity give one value; empty or ungradable is null', () => {
  assert.equal(aggregateScorePct([{ activityId: 1, score: 3, maxScore: 10 }, { activityId: 1, score: 3, maxScore: 10 }]), 30);
  assert.equal(aggregateScorePct([]), null);
  assert.equal(aggregateScorePct([{ activityId: 1, score: 5, maxScore: 0 }]), null);
});

const r1 = (pct, recent = []) => evaluateRules({ topics: [{ topicId: 1, title: 'Loops', pct }], recent, now }, T);

test('R1 LOW_SCORE: below threshold fires, at and above do not, null never does', () => {
  assert.deepEqual(r1(49.99).map((r) => r.ruleCode), ['LOW_SCORE']);
  assert.equal(r1(50).length, 0);
  assert.equal(r1(80).length, 0);
  assert.equal(r1(null).length, 0);
  assert.match(r1(30)[0].reason, /Loops.*30%.*50%/);
});

test('R1 dedupe: same rule and topic within 7 days is suppressed, older or other topic is not', () => {
  assert.equal(r1(10, [{ ruleCode: 'LOW_SCORE', topicId: 1, createdAt: daysAgo(6) }]).length, 0);
  assert.equal(r1(10, [{ ruleCode: 'LOW_SCORE', topicId: 1, createdAt: daysAgo(7) }]).length, 1);
  assert.equal(r1(10, [{ ruleCode: 'LOW_SCORE', topicId: 2, createdAt: daysAgo(1) }]).length, 1);
  assert.equal(r1(10, [{ ruleCode: 'INACTIVE', topicId: 1, createdAt: daysAgo(1) }]).length, 1);
});

test('R2 INACTIVE: fires at N days since the last event, not before, and not for a student with no events', () => {
  const run = (lastEvent) => evaluateRules({ topics: [], lastEvent, now }, T);
  assert.deepEqual(run({ at: daysAgo(7), topicId: 3 }).map((r) => [r.ruleCode, r.topicId]), [['INACTIVE', 3]]);
  assert.equal(run({ at: daysAgo(6.9), topicId: 3 }).length, 0);
  assert.equal(run(null).length, 0);
  assert.equal(run({ at: daysAgo(30), topicId: null }).length, 0);
});

test('R3 FOCUS_LOSS: fires only above the limit, carries the activity, and is deduped per topic', () => {
  const ts = (count) => [{ activityId: 9, topicId: 4, title: 'Joins', count }];
  assert.equal(evaluateRules({ tabSwitches: ts(10), now }, T).length, 0);
  const [rec] = evaluateRules({ tabSwitches: ts(11), now }, T);
  assert.deepEqual([rec.ruleCode, rec.topicId, rec.activityId], ['FOCUS_LOSS', 4, 9]);
  assert.equal(evaluateRules({ tabSwitches: ts(11), recent: [{ ruleCode: 'FOCUS_LOSS', topicId: 4, createdAt: daysAgo(2) }], now }, T).length, 0);
});

test('thresholds come from the argument, not constants', () => {
  assert.equal(evaluateRules({ topics: [{ topicId: 1, title: 'x', pct: 70 }], now }, { ...T, lowScorePct: 75 }).length, 1);
});
