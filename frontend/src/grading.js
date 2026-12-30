import { api } from './api.js';

// FR4.4 faculty grading helpers. Shapes follow docs/technical/api.md (grading-queue, submissions, grade).
export const FEEDBACK_MAX = 8000;
export const STATUS_FILTERS = { all: 'All', pending: 'Pending', Graded: 'Graded' };

// The staff sidebar and the page under it both ask for the queue on load: share one in-flight request.
let queueInFlight = null;
export const loadQueue = () => {
  queueInFlight ??= api('GET', '/grading-queue').finally(() => { queueInFlight = null; });
  return queueInFlight;
};

/** filter: 'all' | 'pending' | 'Graded'. */
export const loadSubmissions = (activityId, filter = 'all') =>
  api('GET', `/activities/${encodeURIComponent(activityId)}/submissions${filter === 'all' ? '' : `?status=${encodeURIComponent(filter)}`}`);

export const loadSubmission = (id) => api('GET', `/submissions/${encodeURIComponent(id)}`);
export const loadResults = (id) => api('GET', `/submissions/${encodeURIComponent(id)}/results`);

export const saveGrade = (id, score, feedback) => api('PATCH', `/submissions/${encodeURIComponent(id)}/grade`, { score, feedback });

/** Returns an error message, or '' when valid. maxScore may be null/undefined (server still enforces it). */
export function validateGrade(score, maxScore, feedback) {
  const n = Number(score);
  if (String(score).trim() === '' || !Number.isFinite(n)) return 'Enter a score as a number.';
  if (n < 0 || (maxScore != null && n > maxScore)) return `Score must be between 0 and ${maxScore ?? 'the maximum'}.`;
  if (feedback.length > FEEDBACK_MAX) return `Feedback must be at most ${FEEDBACK_MAX} characters.`;
  return '';
}

/** A quiz attempt is stored as option ids; show the question and the chosen answer instead of raw JSON. */
export function quizAnswerText(content, questions) {
  let answers;
  try { answers = JSON.parse(content).answers; } catch { return content; }
  if (!Array.isArray(answers) || !questions?.length) return content;
  return questions.map((q, i) => {
    const chosen = q.options.filter((o) => answers.some((a) => a.questionId === q.questionId && a.optionId === o.optionId));
    const mark = chosen.length && chosen.every((o) => o.isCorrect) ? 'correct' : 'wrong';
    return `${i + 1}. ${q.questionText}\n   ${chosen.map((o) => o.optionText).join(', ') || 'No answer'} (${mark})`;
  }).join('\n\n');
}
