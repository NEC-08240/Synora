import { api } from './api.js';

// SCR-05 faculty authoring helpers. Shapes follow docs/technical/api.md (Assessment) and backend/src/assessment/activities.js.
export const ACTIVITY_TYPES = ['Quiz', 'Coding', 'SQL', 'Assignment', 'Practice'];
export const MAX_TEXT = 20000;
export const MAX_TITLE = 150;
export const MAX_TIME_LIMIT_MS = 600000;
export const MAX_OPTIONS = 10;
export const MAX_TEST_CASES = 50;
export const MAX_IO = 10000;

const id = (v) => encodeURIComponent(v);
export const loadTopics = async (subjectId) => (await api('GET', `/subjects/${id(subjectId)}/topics`)).topics;
export const loadTopicActivities = async (topicId) => (await api('GET', `/topics/${id(topicId)}/activities`)).activities;
export const loadActivityForEdit = async (activityId) => (await api('GET', `/activities/${id(activityId)}`)).activity;
export const createActivity = async (topicId, body) => (await api('POST', `/topics/${id(topicId)}/activities`, body)).activity;
export const updateActivity = async (activityId, body) => (await api('PATCH', `/activities/${id(activityId)}`, body)).activity;
export const setStatus = async (activityId, status) => (await api('POST', `/activities/${id(activityId)}/status`, { status })).activity;
export const saveQuestions = async (activityId, questions) => (await api('PUT', `/activities/${id(activityId)}/questions`, { questions })).questions;
export const saveTestCases = async (activityId, testCases) => (await api('PUT', `/activities/${id(activityId)}/test-cases`, { testCases })).testCases;
export const saveSqlSpec = async (activityId, body) => (await api('PUT', `/activities/${id(activityId)}/sql-spec`, body)).sqlSpec;

const blank = (v) => String(v ?? '').trim() === '';
const isPositive = (v) => !blank(v) && Number.isFinite(Number(v)) && Number(v) > 0;

/** Practice is never graded; every other type is (backend rule). */
export const isGradedType = (type) => type !== 'Practice';
/** Quiz questions, test cases and SQL specs are only editable while Draft. */
export const isEditable = (activity) => activity?.status === 'Draft';
export const canPublish = (activity) => activity?.status === 'Draft';
export const canArchive = (activity) => activity?.status === 'Draft' || activity?.status === 'Published';

/** Returns { field: message }; empty object when valid. Quiz maxScore is derived from question points by the server. */
export function validateActivity(f) {
  const e = {};
  if (blank(f.title)) e.title = 'Enter a title.';
  else if (f.title.length > MAX_TITLE) e.title = `Title must be at most ${MAX_TITLE} characters.`;
  if (blank(f.instructions)) e.instructions = 'Enter the instructions.';
  else if (f.instructions.length > MAX_TEXT) e.instructions = `Instructions must be at most ${MAX_TEXT} characters.`;
  if (!ACTIVITY_TYPES.includes(f.activityType)) e.activityType = 'Choose a type.';
  if (isGradedType(f.activityType) && f.activityType !== 'Quiz' && !isPositive(f.maxScore)) e.maxScore = 'Enter a maximum score greater than 0.';
  if (!blank(f.timeLimitMs) && !(Number.isInteger(Number(f.timeLimitMs)) && Number(f.timeLimitMs) >= 1 && Number(f.timeLimitMs) <= MAX_TIME_LIMIT_MS)) e.timeLimitMs = `Time limit must be a whole number from 1 to ${MAX_TIME_LIMIT_MS} ms.`;
  if (String(f.starterCode ?? '').length > MAX_TEXT) e.starterCode = `Starter code must be at most ${MAX_TEXT} characters.`;
  if (String(f.hints ?? '').length > MAX_TEXT) e.hints = `Hints must be at most ${MAX_TEXT} characters.`;
  return e;
}

/** Form values -> API body. On create the type is included; on edit it is immutable and omitted. Cleared optionals send null. */
export function toActivityBody(f, { creating }) {
  const graded = isGradedType(f.activityType);
  const body = { title: f.title.trim(), instructions: f.instructions, starterCode: f.starterCode ?? '', hints: f.hints ?? '' };
  if (creating) { body.activityType = f.activityType; body.isGraded = graded; }
  if (graded && f.activityType !== 'Quiz') body.maxScore = Number(f.maxScore);
  if (creating && f.activityType === 'Quiz') body.maxScore = 1; // placeholder; the server replaces it with the sum of question points on save
  body.timeLimitMs = blank(f.timeLimitMs) ? (creating ? undefined : null) : Number(f.timeLimitMs);
  if (creating) { if (blank(body.starterCode)) delete body.starterCode; if (blank(body.hints)) delete body.hints; }
  else { if (blank(body.starterCode)) body.starterCode = null; if (blank(body.hints)) body.hints = null; }
  return body;
}

export const emptyOption = () => ({ optionText: '', isCorrect: false });
export const emptyQuestion = () => ({ questionText: '', explanation: '', points: '1', options: [emptyOption(), emptyOption()] });

/** Returns an array (one entry per question, '' when ok) plus a top-level message; `ok` is true when nothing is wrong. */
export function validateQuestions(questions) {
  if (!questions.length) return { ok: false, message: 'Add at least one question.', perQuestion: [] };
  const perQuestion = questions.map((q) => {
    if (blank(q.questionText)) return 'Enter the question text.';
    if (!isPositive(q.points)) return 'Points must be greater than 0.';
    if (q.options.length < 2) return 'Add at least two options.';
    if (q.options.length > MAX_OPTIONS) return `Use at most ${MAX_OPTIONS} options.`;
    if (q.options.some((o) => blank(o.optionText))) return 'Every option needs text.';
    const correct = q.options.filter((o) => o.isCorrect).length;
    if (correct !== 1) return correct === 0 ? 'Mark exactly one option as correct.' : 'Only one option can be correct.';
    return '';
  });
  return { ok: perQuestion.every((m) => !m), message: '', perQuestion };
}

export const toQuestionsBody = (questions) => questions.map((q) => ({
  questionText: q.questionText.trim(),
  explanation: q.explanation ?? '',
  points: Number(q.points),
  options: q.options.map((o) => ({ optionText: o.optionText.trim(), isCorrect: Boolean(o.isCorrect) })),
}));

export const fromQuestions = (questions = []) => questions.map((q) => ({
  questionText: q.questionText, explanation: q.explanation ?? '', points: String(q.points),
  options: q.options.map((o) => ({ optionText: o.optionText, isCorrect: o.isCorrect })),
}));

export const questionPointsTotal = (questions) => questions.reduce((s, q) => s + (Number(q.points) || 0), 0);

export function validateTestCases(cases) {
  if (!cases.length) return 'Add at least one test case.';
  if (cases.length > MAX_TEST_CASES) return `Use at most ${MAX_TEST_CASES} test cases.`;
  const i = cases.findIndex((c) => blank(c.expectedOutput));
  if (i >= 0) return `Test case ${i + 1} needs an expected output.`;
  const j = cases.findIndex((c) => c.expectedOutput.length > MAX_IO || String(c.inputData ?? '').length > MAX_IO);
  if (j >= 0) return `Test case ${j + 1} is longer than ${MAX_IO} characters.`;
  return '';
}

export const toTestCasesBody = (cases) => cases.map((c) => (blank(c.inputData) ? { expectedOutput: c.expectedOutput } : { inputData: c.inputData, expectedOutput: c.expectedOutput }));

/**
 * SQL expected result is edited as JSON text: {"columns":["a"],"rows":[[1]],"orderMatters":false}.
 * Returns { error } or { value } (same rules as the server's parseExpectedResult; the server stays authoritative).
 */
export function parseExpectedResult(text) {
  let v;
  try { v = JSON.parse(text); } catch { return { error: 'Expected result must be valid JSON.' }; }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return { error: 'Expected result must be a JSON object.' };
  const { columns, rows, orderMatters } = v;
  if (!Array.isArray(columns) || !columns.length || columns.some((c) => typeof c !== 'string' || !c.trim())) return { error: 'columns must be a non-empty list of names.' };
  if (new Set(columns.map((c) => c.toLowerCase())).size !== columns.length) return { error: 'Column names must be unique.' };
  const scalar = (x) => x === null || ['string', 'number', 'boolean'].includes(typeof x);
  if (!Array.isArray(rows) || rows.some((r) => !Array.isArray(r) || r.length !== columns.length || !r.every(scalar))) return { error: 'rows must be a list with one value per column in every row.' };
  if (typeof orderMatters !== 'boolean') return { error: 'orderMatters must be true or false.' };
  return { value: { columns, rows, orderMatters } };
}

export function validateSqlSpec(setupScript, expectedText) {
  if (blank(setupScript)) return { error: 'Enter the setup script.' };
  if (setupScript.length > MAX_TEXT) return { error: `Setup script must be at most ${MAX_TEXT} characters.` };
  const parsed = parseExpectedResult(expectedText);
  return parsed.error ? parsed : { value: { setupScript, expectedResult: parsed.value } };
}

/** The faculty projection returns ExpectedResult as the stored JSON string; accept an object too. */
export const expectedResultText = (er) => {
  if (!er) return '{\n  "columns": [],\n  "rows": [],\n  "orderMatters": false\n}';
  let v = er;
  if (typeof er === 'string') { try { v = JSON.parse(er); } catch { return er; } }
  return JSON.stringify(v, null, 2);
};

/** Server message for a failed save, with field details appended when present. */
export const errorText = (e) => (e?.details && typeof e.details === 'object' ? `${e.message}: ${Object.values(e.details).join('; ')}` : e?.message ?? 'Something went wrong.');

/* Topics and lessons (FR4.2-4.4). Nothing is deleted: status moves Draft, Published, Archived. */
export const nextOrder = (items) => Math.max(0, ...items.map((i) => i.orderIndex)) + 1;
export const createTopic = (subjectId, body) => api('POST', `/subjects/${id(subjectId)}/topics`, body);
export const setTopicStatus = (topicId, status) => api('PATCH', `/topics/${id(topicId)}`, { status });
export const renameTopic = (topicId, title) => api('PATCH', `/topics/${id(topicId)}`, { title });
export const loadLessons = async (topicId) => (await api('GET', `/topics/${id(topicId)}/lessons`)).lessons;
export const loadLesson = async (lessonId) => (await api('GET', `/lessons/${id(lessonId)}`)).lesson;
/** Creates when lessonId is null, otherwise updates. */
export const saveLesson = async ({ topicId, lessonId }, body) =>
  (await (lessonId ? api('PATCH', `/lessons/${id(lessonId)}`, body) : api('POST', `/topics/${id(topicId)}/lessons`, body))).lesson;
export const addResource = async (lessonId, body) => (await api('POST', `/lessons/${id(lessonId)}/resources`, body)).resource;
export const saveResource = async (lessonId, resourceId, body) => (await api('PATCH', `/lessons/${id(lessonId)}/resources/${id(resourceId)}`, body)).resource;
export const removeResource = (lessonId, resourceId) => api('DELETE', `/lessons/${id(lessonId)}/resources/${id(resourceId)}`);
