import { Router } from 'express';
import { tooManyRequests } from '../http.js';
import { validate } from '../validate.js';
import { isCodeRunnerAvailable, runCode } from './code.js';
import { isSqlSandboxAvailable, runSql } from './sql.js';
import { recordPracticeRun } from './record.js';

export const executeRouter = Router();

// Optional: the task or lesson the run belongs to (FR5.1). Never forwarded to the runner.
const CONTEXT_RULES = { activityId: { type: 'int', min: 1 }, lessonId: { type: 'int', min: 1 } };

// Piston runs jobs one at a time, so cap in-flight code runs per user: one student's loops must not queue everyone.
export const MAX_CODE_IN_FLIGHT_PER_USER = 2;
const inFlight = new Map();
const sqlInFlight = new Map();

async function withUserSlot(map, uid, run) {
  const n = map.get(uid) ?? 0;
  if (n >= MAX_CODE_IN_FLIGHT_PER_USER) throw tooManyRequests('You already have runs in progress. Wait for them to finish.');
  map.set(uid, n + 1);
  try {
    return await run();
  } finally {
    const left = map.get(uid) - 1;
    if (left <= 0) map.delete(uid); else map.set(uid, left);
  }
}


executeRouter.get('/status', (req, res) => {
  res.json({ code: isCodeRunnerAvailable(), sql: isSqlSandboxAvailable() });
});

executeRouter.post('/code', async (req, res, next) => {
  try {
    const body = validate(req.body, {
      language: { type: 'enum', values: ['c', 'cpp'], required: true },
      source: { type: 'string', max: 64 * 1024, required: true },
      stdin: { type: 'string', max: 16 * 1024 },
      ...CONTEXT_RULES,
    });
    const { activityId, lessonId, ...job } = body;
    const result = await withUserSlot(inFlight, req.user.UserId, () => runCode(job));
    recordPracticeRun(req.user, { activityId, lessonId }); // not awaited: it never rejects
    res.json(result);
  } catch (err) {
    next(err);
  }
});

executeRouter.post('/sql', async (req, res, next) => {
  try {
    const body = validate(req.body, {
      sql: { type: 'string', max: 16 * 1024, required: true },
      setupScript: { type: 'string', max: 64 * 1024 },
      ...CONTEXT_RULES,
    });
    const { activityId, lessonId, ...job } = body;
    const result = await withUserSlot(sqlInFlight, req.user.UserId, () => runSql(job));
    recordPracticeRun(req.user, { activityId, lessonId });
    res.json(result);
  } catch (err) {
    next(err);
  }
});
