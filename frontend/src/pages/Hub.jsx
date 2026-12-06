import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import Shell, { Skeleton, card } from '../components/Shell.jsx';
import Bar from '../components/Bar.jsx';
import Orb from '../components/Orb.jsx';
import { lastLessonKey, parseLessonId } from '../uiState.js';
import { useAuth } from '../auth.jsx';
import { loadMyProgress, loadMyRecommendations, overallPct, pctText, recommendationLink, ruleLabel, topRecommendations } from '../progress.js';

/** SCR-02 Student Learning Hub: allocated subjects, expand to topics and lessons. */
export default function Hub() {
  const { user } = useAuth();
  const [subjects, setSubjects] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;
    api('GET', '/subjects')
      .then((d) => { if (!ignore) setSubjects(d.subjects); })
      .catch((e) => { if (!ignore) setError(e.message); });
    return () => { ignore = true; };
  }, []);

  const firstName = user?.name?.split(' ')[0] ?? '';
  const firstLesson = useFirstLesson(subjects?.[0]?.subjectId);

  return (
    <Shell title="Learning Hub">
      <h1 className="text-3xl font-semibold">Welcome back{firstName ? `, ${firstName}` : ''}</h1>
      <p className="mb-6 mt-1 text-muted">Pick up where you left off, or open a subject below.</p>
      <TalkToSynora userId={user?.userId} firstLesson={firstLesson} />
      <HubSummary subjects={subjects} firstLesson={firstLesson} />
      <h2 className="mb-3 text-lg font-semibold">Your subjects</h2>
      {error && <p role="alert" className="alert">{error}</p>}
      {!subjects && !error && <Skeleton className="h-36" />}
      {subjects && subjects.length === 0 && <p className="text-muted">No subjects are assigned to your batch yet. Ask your faculty or administrator to add them, then reload.</p>}
      <div className="grid items-start gap-4 [grid-template-columns:repeat(auto-fit,minmax(16rem,1fr))]">
        {subjects?.map((s) => <SubjectCard key={s.subjectId} subject={s} />)}
      </div>
    </Shell>
  );
}

/** Overall progress bar and up to 3 recommendations; each part is hidden if its request fails, so the Hub never blocks. */
function HubSummary({ subjects, firstLesson }) {
  const [progress, setProgress] = useState(null);
  const [recs, setRecs] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let ignore = false;
    loadMyProgress().then((d) => { if (!ignore) setProgress(d); }).catch(() => { if (!ignore) setFailed(true); });
    loadMyRecommendations().then((d) => { if (!ignore) setRecs(topRecommendations(d)); }).catch(() => { if (!ignore) setFailed(true); });
    return () => { ignore = true; };
  }, []);

  const overall = overallPct(progress);
  const cards = recs ?? [];
  return (
    <section aria-labelledby="h-summary" className="mb-8">
      <h2 id="h-summary" className="sr-only">Your progress and recommendations</h2>
      {overall !== null && (
        <div className={`${card} mb-4 flex flex-wrap items-center gap-6`}>
          <Ring value={overall} />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Overall progress</p>
            <p className="mb-3 text-sm text-muted">Average score across your graded topics: {pctText(overall)}</p>
            <Bar value={overall} label={`Overall progress: ${pctText(overall)}`} />
            <Link to="/learn/progress" className="mt-3 inline-block text-sm font-medium text-primary hover:underline">See progress by topic</Link>
          </div>
        </div>
      )}
      {progress && overall === null && <StartHere subject={subjects?.[0]} lesson={firstLesson} />}
      {progress && overall === null && <p className="text-sm text-muted">No graded work yet. Finish an assessment and your progress will show here.</p>}
      {cards.length > 0 && <h3 className="mb-3 mt-6 font-semibold">Recommended for you</h3>}
      {cards.length > 0 && (
        <ul className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(16rem,1fr))]">
          {cards.map((r) => (
            <li key={r.recommendationId} className={card}>
              <p className="font-semibold">{ruleLabel(r.ruleCode)}: {r.topicTitle}</p>
              <p className="text-sm text-muted">{r.reason}</p>
              <Link to={recommendationLink(r)} className="mt-2 inline-block text-sm text-primary hover:underline">
                {r.activityId != null ? 'Open activity' : 'Go to topic activities'}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {recs && cards.length === 0 && <p className="text-sm text-muted">No recommendations yet. They appear after you finish an assessment.</p>}
      {failed && <p className="mt-2 text-xs text-muted">Your progress could not be loaded. Reload the page to try again.</p>}
    </section>
  );
}

/** Progress ring; the value is printed in the centre so colour is not the only cue. */
function Ring({ value }) {
  const c = 2 * Math.PI * 34;
  const v = Math.min(100, Math.max(0, value));
  return (
    <div className="relative h-20 w-20 shrink-0" aria-hidden="true">
      <svg viewBox="0 0 80 80" className="h-20 w-20 -rotate-90">
        <circle cx="40" cy="40" r="34" fill="none" stroke="var(--color-sunken)" strokeWidth="8" />
        <circle cx="40" cy="40" r="34" fill="none" stroke="var(--color-primary)" strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold tabular-nums">{Math.round(v)}%</span>
    </div>
  );
}

/** First lesson of a subject (first topic that has one), or null. Looked up once and shared by the hero and StartHere. */
function useFirstLesson(subjectId) {
  const [lesson, setLesson] = useState(null);
  useEffect(() => {
    if (subjectId == null) return undefined;
    let ignore = false;
    (async () => {
      const { topics } = await api('GET', `/subjects/${subjectId}/topics`);
      for (const t of topics) {
        const { lessons } = await api('GET', `/topics/${t.topicId}/lessons`);
        if (lessons.length) { if (!ignore) setLesson(lessons[0]); return; }
      }
    })().catch(() => {}); // optional shortcut: the subject cards below still work
    return () => { ignore = true; };
  }, [subjectId]);
  return lesson;
}

/** Hero: the voice tutor. Opens the student's last lesson in this browser (else the first) with the tutor pane up. */
function TalkToSynora({ userId, firstLesson }) {
  let last = null;
  try { last = parseLessonId(localStorage.getItem(lastLessonKey(userId))); } catch { /* storage off */ }
  const lessonId = last ?? firstLesson?.lessonId;
  return (
    <section aria-labelledby="h-talk" className={`${card} dot-grid mb-8 flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left`}>
      <Orb size={88} />
      <div className="min-w-0 flex-1">
        <p className="font-mono text-xs text-muted">{'// voice tutor'}</p>
        <h2 id="h-talk" className="mt-1 text-xl font-semibold tracking-tight">Talk to Synora</h2>
        <p className="mt-1 text-sm text-muted">Ask about any lesson, by voice or text.</p>
      </div>
      {lessonId != null && (
        <Link to={`/learn/lessons/${lessonId}`} state={{ tutor: true }} className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-primary-hover">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
          {last != null ? 'Open my last lesson' : 'Start talking'}
        </Link>
      )}
    </section>
  );
}

/** New student call to action: link to the first lesson of the first subject. */
function StartHere({ subject, lesson }) {
  if (!lesson) return null;
  return (
    <div className={`${card} mb-4 flex flex-wrap items-center justify-between gap-4 border-l-4 border-l-primary`}>
      <div className="min-w-0">
        <p className="text-sm text-muted">First lesson in {subject.title}</p>
        <p className="text-lg font-semibold">{lesson.title}</p>
      </div>
      <Link to={`/learn/lessons/${lesson.lessonId}`} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover">Start lesson</Link>
    </div>
  );
}

/** Badge text (C / C++ / SQL) from subject title or code; falls back to the first letter. */
function badgeFor(subject) {
  const t = `${subject.code ?? ''} ${subject.title ?? ''}`;
  if (/c\+\+|cpp/i.test(t)) return 'C++';
  if (/sql/i.test(t)) return 'SQL';
  if (/\bc\b/i.test(t)) return 'C';
  return (subject.title ?? '?').charAt(0).toUpperCase();
}

function SubjectCard({ subject }) {
  const [topics, setTopics] = useState(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');

  const toggle = async () => {
    setOpen(!open);
    if (topics) return;
    setError('');
    try {
      const { topics: t } = await api('GET', `/subjects/${subject.subjectId}/topics`);
      // One failed lesson request should not blank the whole subject.
      const settled = await Promise.allSettled(
        t.map((topic) => api('GET', `/topics/${topic.topicId}/lessons`)),
      );
      setTopics(t.map((topic, i) => ({
        ...topic,
        lessons: settled[i].status === 'fulfilled' ? settled[i].value.lessons : [],
        lessonsFailed: settled[i].status === 'rejected',
      })));
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className={card}>
      <button onClick={toggle} className="w-full text-left" aria-expanded={open}>
        <span aria-hidden="true" className="mb-3 flex h-10 w-10 items-center justify-center rounded-md bg-primary-soft text-sm font-bold text-primary">{badgeFor(subject)}</span>
        <h2 className="text-lg font-semibold">{subject.title}</h2>
        <p className="text-sm text-muted">{subject.description}</p>
        <p className="mt-2 text-xs text-primary">{subject.topicCount} topics <span aria-hidden="true">{open ? "▲" : "▼"}</span></p>
      </button>
      {open && (
        <ul className="mt-4 space-y-3 border-t border-border pt-4">
          {error && <li role="alert" className="alert">{error}</li>}
          {!topics && !error && <li className="text-sm text-muted">Loading topics…</li>}
          {topics?.map((t) => (
            <li key={t.topicId}>
              <p className="text-sm font-semibold">{t.title}</p>
              <ul className="ml-3 mt-1 space-y-1">
                {t.lessons.map((l) => (
                  <li key={l.lessonId}>
                    <Link to={`/learn/lessons/${l.lessonId}`} className="text-sm text-muted hover:text-primary">› {l.title}</Link>
                  </li>
                ))}
                <li><Link to={`/learn/topics/${t.topicId}/activities`} className="text-sm text-muted hover:text-primary">› Assessments</Link></li>
                {t.lessonsFailed && <li role="alert" className="alert">Could not load the lessons for this topic. Close and reopen the subject to retry.</li>}
                {!t.lessonsFailed && t.lessons.length === 0 && <li className="text-xs text-muted">No lessons here yet. Check back soon.</li>}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
