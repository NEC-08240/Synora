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

/** Course-map stop state per topic: graded = done, the first ungraded = now, the rest = next. */
export const trailStops = (topics, progress) => {
  const done = gradedTopicIds(progress);
  let nowSet = false;
  return (topics ?? []).map((t) => {
    if (done.has(String(t.topicId))) return { ...t, stop: 'done' };
    if (!nowSet) { nowSet = true; return { ...t, stop: 'now' }; }
    return { ...t, stop: 'next' };
  });
};

/**
 * The first n ungraded topics, across all subjects, that have something to submit. Loads one topic at a time and
 * stops at n, to stay under the rate limit. A failed activity request keeps the topic; a failed subject is skipped.
 */
export const upcomingTopics = async (subjects, progress, loadTopics, loadActivities, n = 3) => {
  const found = [];
  for (const subject of subjects) {
    const topics = await loadTopics(subject.subjectId).catch(() => []);
    for (const t of pendingAssessments(topics, progress, Infinity)) {
      const open = await loadActivities(t.topicId).then(
        (a) => a.some((x) => x.status !== 'Archived' && x.activityType !== 'Practice'), () => true);
      if (open) found.push({ ...t, subjectTitle: subject.title });
      if (found.length === n) return found;
    }
  }
  return found;
};

/** Assessments still to take: ungraded topics in course order, at most n. */
export const pendingAssessments = (topics, progress, n = 3) => {
  const done = gradedTopicIds(progress);
  return (topics ?? []).filter((t) => !done.has(String(t.topicId))).slice(0, n);
};
