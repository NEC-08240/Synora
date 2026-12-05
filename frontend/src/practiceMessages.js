export const OUTPUT_LIMIT_NOTICE = 'Output limit reached; check for an endless loop.';
export const RUNS_BUSY_NOTICE = 'Wait for your current runs to finish.';

/** Text shown when a run request fails: 429 means the per-user in-flight cap (or rate limit). */
export const runErrorMessage = (e) => (e?.status === 429 ? RUNS_BUSY_NOTICE : e.message);
