import { useEffect, useRef, useState } from 'react';
import { api } from './api.js';

const DRAFT_DELAY_MS = 1500;
const path = (activityId, tail) => `/activities/${encodeURIComponent(activityId)}/${tail}`;

export const loadDraft = async (activityId) => (await api('GET', path(activityId, 'draft'))).content;
/** The API rejects a blank draft, so a cleared editor keeps the last saved text. */
export const saveDraft = async (activityId, content, options) => (content.trim() ? api('PUT', path(activityId, 'draft'), { content }, options) : null);
// At most one event per 5 s (#72), so flicking between tabs cannot flood the log.
let lastSwitch = -Infinity;
export function recordTabSwitch(activityId, now = Date.now()) {
  if (now - lastSwitch < 5000) return Promise.resolve();
  lastSwitch = now;
  return api('POST', path(activityId, 'events'), { eventType: 'TabSwitch' });
}

/**
 * Restores the student's saved draft, then saves 1.5 s after the last edit (and on leaving the page).
 * `edit` must be called for user typing only, so a restore or starter code is never saved back.
 */
export function useDraft(activityId, restore) {
  const [note, setNote] = useState('');
  const pending = useRef(null);
  const timer = useRef(null);
  const typed = useRef(false);
  const blocked = useRef(false); // the saved draft could not be read, so do not overwrite it

  const flush = (options) => {
    clearTimeout(timer.current);
    const content = pending.current;
    pending.current = null;
    if (content === null) return;
    saveDraft(activityId, content, options)
      .then((saved) => { if (saved) setNote('Draft saved'); })
      .catch(() => {
        pending.current ??= content; // retried on the next flush
        setNote('Draft not saved');
      });
  };

  useEffect(() => {
    if (!activityId) return undefined;
    let ignore = false;
    blocked.current = false;
    loadDraft(activityId)
      .then((content) => { if (!ignore && content && !typed.current) restore(content); })
      .catch((e) => {
        // 4xx means there is no draft to lose (faculty preview, unsupported type); a timeout or server error does not.
        if (ignore || (e.status >= 400 && e.status < 500)) return;
        blocked.current = true;
        pending.current = null;
        setNote('Your saved draft could not be loaded. Reload the page; nothing is auto-saved until then.');
      });
    // A reload or tab close never unmounts; keepalive lets the last save outlive the page.
    const leave = () => flush({ keepalive: true });
    window.addEventListener('pagehide', leave);
    return () => { ignore = true; window.removeEventListener('pagehide', leave); flush(); };
  }, [activityId]);

  const edit = (content) => {
    if (!activityId || blocked.current) return;
    typed.current = true;
    pending.current = content;
    setNote('');
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, DRAFT_DELAY_MS);
  };

  return { edit, note };
}

/** Records each time the tab is hidden while a student has an activity open (R3 FOCUS_LOSS). */
export function useTabSwitch(activityId) {
  useEffect(() => {
    if (!activityId) return undefined;
    const onChange = () => { if (document.hidden) recordTabSwitch(activityId).catch(() => {}); };
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, [activityId]);
}
