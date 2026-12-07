import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import Shell, { Skeleton, card } from '../components/Shell.jsx';
import Bar from '../components/Bar.jsx';
import { ArrowRight, ChevronDown, Mic, Play } from 'lucide-react';
import * as m from 'motion/react-m';
import Orb from '../components/Orb.jsx';
import { lastLessonKey, parseLessonId } from '../uiState.js';
import { useAuth } from '../auth.jsx';
import { loadMyProgress, loadMyRecommendations, overallPct, pctText, recommendationLink, ruleLabel, subjectProgress, topRecommendations } from '../progress.js';

/** SCR-02 Student Learning Hub: allocated subjects, expand to topics and lessons. */
export default function Hub() {
  const { user } = useAuth();
  const [subjects, setSubjects] = useState(null);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(null);
  const [progressFailed, setProgressFailed] = useState(false);

  useEffect(() => {
    let ignore = false;
    loadMyProgress().then((d) => { if (!ignore) setProgress(d); }).catch(() => { if (!ignore) setProgressFailed(true); });
    api('GET', '/subjects')
      .then((d) => { if (!ignore) setSubjects(d.subjects); })
      .catch((e) => { if (!ignore) setError(e.message); });
    return () => { ignore = true; };
  }, []);

  const firstName = user?.name?.split(' ')[0] ?? '';
  const firstLesson = useFirstLesson(subjects?.[0]?.subjectId);

  return (
    <Shell title="Learning Hub">
      <div className="mb-10 grid gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <TalkToSynora userId={user?.userId} firstLesson={firstLesson} firstName={firstName} />
        <ProgressCard progress={progress} failed={progressFailed} />
      </div>
      <HubSummary subjects={subjects} firstLesson={firstLesson} progress={progress} />
      <div className="mb-4 mt-12 flex items-baseline justify-between gap-3">
        <h2 className="text-xl">Your courses</h2>
        {subjects?.length > 0 && <p className="text-sm text-muted-foreground">{subjects.length} {subjects.length === 1 ? 'course' : 'courses'}</p>}
      </div>
      {error && <p role="alert" className="alert">{error}</p>}
      {!subjects && !error && <Skeleton className="h-44" />}
      {subjects && subjects.length === 0 && <p className="text-muted-foreground">No subjects are assigned to your batch yet. Ask your faculty or administrator to add them, then reload.</p>}
      <div className="grid items-start gap-4 [grid-template-columns:repeat(auto-fill,minmax(17rem,1fr))]">
        {subjects?.map((s, i) => (
          <m.div key={s.subjectId} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 26, delay: Math.min(i, 6) * 0.05 }}>
            <SubjectCard subject={s} tone={i % TONES.length} progress={progress} />
          </m.div>
        ))}
      </div>
    </Shell>
  );
}

/** Next steps: first lesson for new students and up to 3 recommendations; hidden parts never block the Hub. */
function HubSummary({ subjects, firstLesson, progress }) {
  const [recs, setRecs] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let ignore = false;
    loadMyRecommendations().then((d) => { if (!ignore) setRecs(topRecommendations(d)); }).catch(() => { if (!ignore) setFailed(true); });
    return () => { ignore = true; };
  }, []);

  const overall = overallPct(progress);
  const cards = recs ?? [];
  return (
    <section aria-labelledby="h-summary">
      <h2 id="h-summary" className="mb-4 text-xl">Next steps</h2>
      {progress && overall === null && <StartHere subject={subjects?.[0]} lesson={firstLesson} />}
      {progress && overall === null && <p className="mb-3 text-sm text-muted-foreground">No graded work yet. Finish an assessment and your progress will show here.</p>}
      {cards.length > 0 && (
        <ol className={`${card} divide-y divide-border p-0`}>
          {cards.map((r, i) => (
            <li key={r.recommendationId} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
              <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mari-soft font-mono text-xs font-semibold text-mari-ink">{String(i + 1).padStart(2, '0')}</span>
              <div className="min-w-0 flex-1 basis-48">
                <p className="font-semibold">{ruleLabel(r.ruleCode)}: {r.topicTitle}</p>
                <p className="text-sm text-muted-foreground">{r.reason}</p>
              </div>
              <Link to={recommendationLink(r)} className="inline-flex h-8 items-center rounded-md border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-muted">
                {r.activityId != null ? 'Open activity' : 'Go to topic activities'}
              </Link>
            </li>
          ))}
        </ol>
      )}
      {recs && cards.length === 0 && <p className="text-sm text-muted-foreground">No recommendations yet. They appear after you finish an assessment.</p>}
      {failed && <p className="mt-2 text-xs text-muted-foreground">Your recommendations could not be loaded. Reload the page to try again.</p>}
    </section>
  );
}

/** Overall score with ring and the count of graded topics; links to the full progress page. */
function ProgressCard({ progress, failed }) {
  const overall = overallPct(progress);
  const graded = (progress ?? []).filter((r) => typeof r.aggregateScorePct === 'number').length;
  return (
    <section aria-labelledby="h-progress" className={`${card} rise rise-2 flex flex-col justify-between gap-5 p-6`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="h-progress" className="eyebrow">Your progress</h2>
          <p className="mt-2 font-display text-4xl font-semibold tracking-tight tabular-nums">{overall === null ? '—' : pctText(overall)}</p>
          <p className="mt-1 text-sm text-muted-foreground">{overall === null ? 'No graded topics yet' : `Average across ${graded} graded ${graded === 1 ? 'topic' : 'topics'}`}</p>
        </div>
        {overall !== null && <Ring value={overall} />}
      </div>
      {overall !== null && <Bar value={overall} label={`Overall progress: ${pctText(overall)}`} />}
      {!progress && !failed && <div className="skeleton h-2" />}
      {failed && <p className="text-xs text-muted-foreground">Your progress could not be loaded. Reload the page to try again.</p>}
      <Link to="/learn/progress" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">See progress by topic<ArrowRight aria-hidden="true" className="size-4" /></Link>
    </section>
  );
}

/** Progress ring; the value is printed in the centre so colour is not the only cue. */
function Ring({ value }) {
  const c = 2 * Math.PI * 34;
  const v = Math.min(100, Math.max(0, value));
  return (
    <div className="relative h-16 w-16 shrink-0" aria-hidden="true">
      <svg viewBox="0 0 80 80" className="h-16 w-16 -rotate-90">
        <circle cx="40" cy="40" r="34" fill="none" stroke="var(--color-sunken)" strokeWidth="8" />
        <circle cx="40" cy="40" r="34" fill="none" stroke="var(--color-primary)" strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold tabular-nums">{Math.round(v)}%</span>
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
function TalkToSynora({ userId, firstLesson, firstName }) {
  let last = null;
  try { last = parseLessonId(localStorage.getItem(lastLessonKey(userId))); } catch { /* storage off */ }
  const lessonId = last ?? firstLesson?.lessonId;
  return (
    <section aria-labelledby="h-welcome" className="rise relative flex flex-col gap-6 overflow-hidden rounded-[var(--radius-card)] border border-border bg-card p-6 shadow-[var(--shadow-card)] sm:flex-row-reverse sm:items-center sm:p-10">
      <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-0 [mask-image:linear-gradient(110deg,black,transparent_60%)]" />
      <div className="relative min-w-0 flex-1">
        <p className="eyebrow">{last != null ? 'Continue learning' : 'Voice tutor'}</p>
        <h1 id="h-welcome" className="mt-2 text-[2rem] leading-[1.05] sm:text-[3.25rem]">Welcome back{firstName && <>, <span className="text-primary">{firstName}</span></>}</h1>
        <p className="mt-2 max-w-md text-muted-foreground">
          <span className="font-semibold text-text">Talk to Synora</span>: ask about any lesson, by voice or text.
        </p>
        {lessonId != null && (
        <Link to={`/learn/lessons/${lessonId}`} state={{ tutor: true }} className="mt-6 inline-flex h-11 items-center gap-2 rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-[0_8px_18px_-8px_rgb(11_122_112/0.7)] hover:bg-primary-hover">
          <Mic aria-hidden="true" className="size-4" />
          {last != null ? 'Open my last lesson' : 'Start talking'}
        </Link>
        )}
      </div>
      <Orb size={72} className="relative sm:hidden" />
      <Orb size={168} className="relative hidden shrink-0 sm:block" />
    </section>
  );
}

/** New student call to action: link to the first lesson of the first subject. */
function StartHere({ subject, lesson }) {
  if (!lesson) return null;
  return (
    <div className={`${card} mb-4 flex flex-wrap items-center justify-between gap-4`}>
      <div className="min-w-0">
        <p className="eyebrow">First lesson · {subject.title}</p>
        <p className="text-lg font-semibold">{lesson.title}</p>
      </div>
      <Link to={`/learn/lessons/${lesson.lessonId}`} className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"><Play aria-hidden="true" className="size-4" />Start lesson</Link>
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

/** Badge tints per course card (decorative; the title carries the meaning). Text colours keep AA on their tint. */
const TONES = ['bg-primary-soft text-primary-ink', 'bg-mari-soft text-mari-ink', 'bg-muted text-foreground'];

function SubjectCard({ subject, tone = 0, progress }) {
  const { graded, pct } = subjectProgress(progress, subject.subjectId);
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
    <div className={`${card} lift p-0`}>
      <button onClick={toggle} className="flex w-full flex-col rounded-[var(--radius-card)] p-5 text-left" aria-expanded={open}>
        {/* Title first in the DOM so the button name starts with it; the badge row is moved up visually. */}
        <h3 className="text-lg">{subject.title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{subject.description}</p>
        <span className="order-first mb-4 flex items-center justify-between">
          <span aria-hidden="true" className={`flex h-11 w-11 items-center justify-center rounded-xl font-display text-sm font-bold ${TONES[tone]}`}>{badgeFor(subject)}</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">{subject.topicCount} topics <ChevronDown aria-hidden="true" className={`size-3.5 transition-transform ${open ? 'rotate-180' : ''}`} /></span>
        </span>
      </button>
      <div className="px-5 pb-5">
        <div className="mb-1.5 flex justify-between text-xs text-muted-foreground">
          <span>{graded ? `${graded} of ${subject.topicCount} topics graded` : 'Not started'}</span>
          {pct !== null && <span className="font-medium tabular-nums text-text">{pctText(pct)}</span>}
        </div>
        <Bar value={pct ?? 0} label={`${subject.title}: ${pct === null ? 'no graded topics yet' : pctText(pct)}`} />
      </div>
      {open && (
        <ul className="space-y-4 border-t border-border px-5 py-4">
          {error && <li role="alert" className="alert">{error}</li>}
          {!topics && !error && <li className="text-sm text-muted-foreground">Loading topics…</li>}
          {topics?.map((t) => (
            <li key={t.topicId}>
              <p className="text-sm font-semibold">{t.title}</p>
              <ul className="ml-1 mt-1.5 space-y-1 border-l-2 border-border pl-3">
                {t.lessons.map((l) => (
                  <li key={l.lessonId}>
                    <Link to={`/learn/lessons/${l.lessonId}`} className="text-sm text-muted-foreground hover:text-primary">{l.title}</Link>
                  </li>
                ))}
                <li><Link to={`/learn/topics/${t.topicId}/activities`} className="text-sm font-medium text-primary hover:underline">Assessments</Link></li>
                {t.lessonsFailed && <li role="alert" className="alert">Could not load the lessons for this topic. Close and reopen the subject to retry.</li>}
                {!t.lessonsFailed && t.lessons.length === 0 && <li className="text-xs text-muted-foreground">No lessons here yet. Check back soon.</li>}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
