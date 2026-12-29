import { api } from './api.js';

// SCR-04 data helpers. Shapes follow backend/src/assessment/project.js (student projection: never isCorrect/explanation).
export const loadActivities = async (topicId) => (await api('GET', `/topics/${encodeURIComponent(topicId)}/activities`)).activities;

export const loadActivity = async (id) => (await api('GET', `/activities/${encodeURIComponent(id)}`)).activity;

/** answers: { [questionId]: optionId[] }. Contract (docs/technical/assessment-spec.md #11): {answers:[{questionId,optionId}]}, one row per chosen option. */
export const toAnswers = (selected) =>
  Object.entries(selected).flatMap(([q, opts]) => [...opts].map((o) => ({ questionId: Number(q), optionId: o })));

export const submitQuiz = (id, selected) => api('POST', `/activities/${encodeURIComponent(id)}/submissions`, { answers: toAnswers(selected) });

/** Coding submits {source}, SQL submits {sql} (backend SUBMIT_FIELD). */
export const submitCode = (activity, text) =>
  api('POST', `/activities/${encodeURIComponent(activity.activityId)}/submissions`, activity.activityType === 'SQL' ? { sql: text } : { source: text });

export const submitAssignment = (id, content) => api('POST', `/activities/${encodeURIComponent(id)}/submissions`, { content });

export const loadAttempts = (id) => api('GET', `/activities/${encodeURIComponent(id)}/submissions/mine`);

/** SCR-04 result line: score and passed/total counts only, never answers. */
export const resultSummary = (result, maxScore) => {
  const parts = [];
  if (result?.score != null) parts.push(`Score: ${result.score} / ${maxScore}`);
  if (result?.total != null) parts.push(`Passed: ${result.passed} / ${result.total}`);
  if (result?.compileError) parts.push('Your code did not compile; press Run to see the compiler message');
  if (result?.timedOut) parts.push('A test ran past the time limit; check for an endless loop');
  return parts.length ? `Your answers were submitted. ${parts.join('. ')}` : 'Your answers were submitted.';
};

/** Calm text for a missing activity (404); other errors keep their own message. */
export const activityError = (e) => (e.status === 404 ? 'This activity is not available.' : e.message);

/** A 500 or a lost connection can arrive after the attempt was saved, so a blind resubmit could add a second one. */
export const submitError = (e) => (e.status === 500 || e.status === 0
  ? 'We could not confirm that your answers were saved. Open this page in a new tab and check Your attempts before submitting again.'
  : activityError(e));
