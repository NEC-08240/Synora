import { api } from './api.js';

// Student course data (SCR-02 Courses). Same endpoints the hub used before the split.
export const loadSubjects = async () => (await api('GET', '/subjects')).subjects;

/** Subject topics with their lessons. One failed lesson request marks that topic, it does not blank the course. */
export const loadCourse = async (subjectId) => {
  const { topics } = await api('GET', `/subjects/${encodeURIComponent(subjectId)}/topics`);
  const settled = await Promise.allSettled(topics.map((t) => api('GET', `/topics/${encodeURIComponent(t.topicId)}/lessons`)));
  return topics.map((t, i) => ({
    ...t,
    lessons: settled[i].status === 'fulfilled' ? settled[i].value.lessons : [],
    lessonsFailed: settled[i].status === 'rejected',
  }));
};

/** Badge text (C / C++ / SQL) from subject title or code; falls back to the first letter. */
export function badgeFor(subject) {
  const t = `${subject.code ?? ''} ${subject.title ?? ''}`;
  if (/c\+\+|cpp/i.test(t)) return 'C++';
  if (/sql/i.test(t)) return 'SQL';
  if (/\bc\b/i.test(t)) return 'C';
  return (subject.title ?? '?').charAt(0).toUpperCase();
}

/** Topic ids that have a graded score in /progress/me. */
export const gradedTopicIds = (progress) =>
  new Set((progress ?? []).filter((r) => typeof r.aggregateScorePct === 'number').map((r) => String(r.topicId)));

/** Course-map stop state per topic: scored with nothing left to submit = done, the first other = now, the rest = next. */
export const trailStops = (topics, progress) => {
  const scored = gradedTopicIds(progress);
  let nowSet = false;
  return (topics ?? []).map((t) => {
    if (scored.has(String(t.topicId)) && !t.openActivities) return { ...t, stop: 'done' };
    if (!nowSet && t.openActivities !== 0) { nowSet = true; return { ...t, stop: 'now' }; }
    return { ...t, stop: 'next' };
  });
};

/** The first n topics, across all subjects, with graded work not yet submitted. Rejects if a request fails. */
export const upcomingTopics = async (subjects, loadTopics, n = 3) => {
  const perSubject = await Promise.all(subjects.map(async (s) =>
    (await loadTopics(s.subjectId)).map((t) => ({ ...t, subjectTitle: s.title }))));
  return perSubject.flat().filter((t) => t.openActivities > 0).slice(0, n);
};
