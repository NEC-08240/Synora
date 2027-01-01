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
 * Autosave that sends nothing until the stored draft has been read, so a slow or failed load can never
 * overwrite it. `loaded` releases what was typed meanwhile; `failed` stops saving for good.
 */
export function createAutosave(save, setNote, delayMs = DRAFT_DELAY_MS) {
  let state = 'loading';
  let pending = null;
  let timer = null;
  const flush = (options) => {
    clearTimeout(timer);
    if (state !== 'ok' || pending === null) return;
    const content = pending;
    pending = null;
    save(content, options)
      .then((saved) => { if (saved) setNote('Draft saved'); })
      .catch(() => {
        pending ??= content; // retried on the next flush
        setNote('Draft not saved');
      });
  };
  return {
    flush,
    edit(content) {
      if (state === 'failed') return;
      pending = content;
      setNote('');
      clearTimeout(timer);
      timer = setTimeout(flush, delayMs);
    },
    loaded() {
      state = 'ok';
      flush();
    },
    failed() {
      state = 'failed';
      pending = null;
      clearTimeout(timer);
      setNote('Your saved draft could not be loaded. Reload the page; nothing is auto-saved until then.');
    },
  };
}

/**
 * Restores the student's saved draft, then saves 1.5 s after the last edit (and on leaving the page).
 * `edit` must be called for user typing only, so a restore or starter code is never saved back.
 * Callers are keyed by activity.
 */
export function useDraft(activityId, restore) {
  const [note, setNote] = useState('');
  const saver = useRef(null);
  const typed = useRef(false);

  useEffect(() => {
    if (!activityId) return undefined;
    let ignore = false;
    const auto = createAutosave((content, options) => saveDraft(activityId, content, options), setNote);
    saver.current = auto;
    loadDraft(activityId)
      .then((content) => {
        if (!ignore && content && !typed.current) restore(content);
        auto.loaded();
      })
      .catch((e) => {
        // Faculty (403) and a missing activity (404) have no draft to lose; anything else might.
        if (e.status === 403 || e.status === 404) auto.loaded();
        else auto.failed();
      });
    // A reload or tab close never unmounts; keepalive lets the last save outlive the page.
    const leave = () => auto.flush({ keepalive: true });
    window.addEventListener('pagehide', leave);
    return () => { ignore = true; window.removeEventListener('pagehide', leave); auto.flush(); };
  }, [activityId]);

  const edit = (content) => {
    if (!activityId) return;
    typed.current = true;
    saver.current?.edit(content);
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
