// Thin fetch wrapper: same-origin /api/v1, cookie auth, JSON in/out, throws on non-2xx.
export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error ?? `The server could not finish that (error ${status}). Try again in a moment.`);
    this.status = status;
    this.details = body?.details;
  }
}

// 401 on these paths is a normal outcome (bad password, no session yet), so it never triggers the handler.
const QUIET_401_PATHS = new Set(['/auth/login', '/auth/me']);
let unauthorizedHandler = null;

/** AuthProvider registers a handler that clears the signed-in user when the session expires. */
export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

// Page loads give up after this so a stalled server shows an error, not "Loading…" for ever. Writes and code runs wait.
const READ_TIMEOUT_MS = 20000;

export async function api(method, path, body, { keepalive = false } = {}) {
  let res;
  let text;
  try {
    res = await fetch(`/api/v1${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
      keepalive,
      signal: method === 'GET' ? AbortSignal.timeout(READ_TIMEOUT_MS) : undefined,
    });
    text = await res.text();
  } catch (err) {
    throw new ApiError(0, { error: err?.name === 'TimeoutError'
      ? 'Synora is taking too long to answer. Reload the page to try again.'
      : 'Could not reach Synora. Check your internet connection and try again.' });
  }
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { if (res.ok) throw new ApiError(res.status, { error: 'The server sent a reply we could not read. Reload the page and try again.' }); }
  if (!res.ok) {
    if (res.status === 401 && !QUIET_401_PATHS.has(path)) unauthorizedHandler?.();
    throw new ApiError(res.status, data);
  }
  return data;
}

// Resource URLs are faculty-authored: only allow web links, never javascript:/data:.
export const safeUrl = (url) => (/^https?:\/\//i.test(url ?? '') ? url : undefined);
