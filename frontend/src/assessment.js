import { api } from './api.js';

// SCR-04 data helpers. Shapes follow backend/src/assessment/project.js (student projection: never isCorrect/explanation).
export const loadActivities = async (topicId) => (await api('GET', `/topics/${encodeURIComponent(topicId)}/activities`)).activities;
