import { api } from './api.js';

// SCR-04 data helpers. Shapes follow backend/src/assessment/project.js (student projection: never isCorrect/explanation).
export const loadActivities = async (topicId) => (await api('GET', `/topics/${encodeURIComponent(topicId)}/activities`)).activities;

export const loadActivity = async (id) => (await api('GET', `/activities/${encodeURIComponent(id)}`)).activity;

/** answers: { [questionId]: optionId[] }. Contract (docs/technical/assessment-spec.md #11): {answers:[{questionId,optionId}]}, one row per chosen option. */
export const toAnswers = (selected) =>
  Object.entries(selected).flatMap(([q, opts]) => [...opts].map((o) => ({ questionId: Number(q), optionId: o })));

export const submitQuiz = (id, selected) => api('POST', `/activities/${encodeURIComponent(id)}/submissions`, { answers: toAnswers(selected) });
