import { Router } from 'express';
import { tooManyRequests } from '../http.js';
import { validate } from '../validate.js';
import { isCodeRunnerAvailable, runCode } from './code.js';
import { isSqlSandboxAvailable, runSql } from './sql.js';

export const executeRouter = Router();

// Piston runs jobs one at a time, so cap in-flight code runs per user: one student's loops must not queue everyone.
export const MAX_CODE_IN_FLIGHT_PER_USER = 2;
const inFlight = new Map();


executeRouter.get('/status', (req, res) => {
  res.json({ code: isCodeRunnerAvailable(), sql: isSqlSandboxAvailable() });
});

executeRouter.post('/code', async (req, res, next) => {
  try {
    const body = validate(req.body, {
      language: { type: 'enum', values: ['c', 'cpp'], required: true },
      source: { type: 'string', max: 64 * 1024, required: true },
      stdin: { type: 'string', max: 16 * 1024 },
    });
    const uid = req.user.UserId;
    const n = inFlight.get(uid) ?? 0;
    if (n >= MAX_CODE_IN_FLIGHT_PER_USER) throw tooManyRequests('You already have runs in progress. Wait for them to finish.');
    inFlight.set(uid, n + 1);
    try {
      res.json(await runCode(body));
    } finally {
      const left = inFlight.get(uid) - 1;
      if (left <= 0) inFlight.delete(uid); else inFlight.set(uid, left);
    }
  } catch (err) {
    next(err);
  }
});

executeRouter.post('/sql', async (req, res, next) => {
  try {
    const body = validate(req.body, {
      sql: { type: 'string', max: 16 * 1024, required: true },
      setupScript: { type: 'string', max: 64 * 1024 },
    });
    res.json(await runSql(body));
  } catch (err) {
    next(err);
  }
});
