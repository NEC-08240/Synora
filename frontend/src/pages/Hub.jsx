import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { loadCourse, loadSubjects, pendingAssessments } from '../courses.js';
import { loadActivities } from '../assessment.js';
import Shell, { card } from '../components/Shell.jsx';
import Bar from '../components/Bar.jsx';
import { ArrowRight, ClipboardCheck, Mic, Play } from 'lucide-react';
import Orb from '../components/Orb.jsx';
import { useAuth } from '../auth.jsx';
import { api } from '../api.js';
import { loadMyProgress, loadMyRecommendations, overallPct, pctText, recommendationLink, ruleLabel, topRecommendations } from '../progress.js';

/** SCR-02 Student dashboard: one screen of status and next steps. Course content lives on /learn/courses. */
export default function Hub() {
  const { user } = useAuth();
  const [subjects, setSubjects] = useState(null);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(null);
  const [progressFailed, setProgressFailed] = useState(false);
  const [last, setLast] = useState(null);

  useEffect(() => {
    let ignore = false;
    // On failure the card falls back to the first lesson.
    api('GET', '/lessons/last').then((d) => { if (!ignore) setLast(d.lessonId); }, () => {});
    loadMyProgress().then((d) => { if (!ignore) setProgress(d); }).catch(() => { if (!ignore) setProgressFailed(true); });
    loadSubjects().then((s) => { if (!ignore) setSubjects(s); }).catch((e) => { if (!ignore) setError(e.message); });
    return () => { ignore = true; };
  }, []);

  const firstName = user?.name?.split(' ')[0] ?? '';
  const course = useFirstCourse(subjects?.[0]?.subjectId);

  return (
    <Shell title="Dashboard">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <TalkToSynora lessonId={last ?? course.lesson?.lessonId} firstName={firstName} />
        <ProgressCard progress={progress} failed={progressFailed} />
      </div>
      {error && <p role="alert" className="alert mt-4">{error}</p>}
      {subjects?.length === 0 && <p className="mt-4 text-muted-foreground">No subjects are assigned to your batch yet. Ask your faculty or administrator to add them, then reload.</p>}
      <div className="mt-4 grid items-start gap-4 lg:grid-cols-3">
        <ContinueCard lastId={last} subject={subjects?.[0]} lesson={course.lesson} />
        <Recommendations />
        <UpcomingAssessments subject={subjects?.[0]} topics={course.topics} progress={progress} />
      </div>
    </Shell>
  );
}

const cardHead = 'mb-3 flex items-baseline justify-between gap-3';
const seeAll = 'inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline';

/** Continue learning: the last lesson opened in this browser, else the first lesson of the first course. */
function ContinueCard({ lastId, subject, lesson }) {
  return (
    <section aria-labelledby="h-continue" className={`${card} flex flex-col gap-4`}>
      <div className={cardHead}>
        <h2 id="h-continue" className="text-lg">Continue learning</h2>
        <Link to="/learn/courses" className={seeAll}>All courses<ArrowRight aria-hidden="true" className="size-4" /></Link>
      </div>
      {lastId != null && <p className="text-sm text-muted-foreground">Pick up where you left off.</p>}
      {lastId == null && lesson && <div><p className="eyebrow">First lesson · {subject?.title}</p><p className="font-semibold">{lesson.title}</p></div>}
      {lastId == null && !lesson && <p className="text-sm text-muted-foreground">Open a course to start your first lesson.</p>}
      {(lastId ?? lesson?.lessonId) != null && (
        <Link to={`/learn/lessons/${lastId ?? lesson.lessonId}`} className="inline-flex h-9 w-fit items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary-hover">
          <Play aria-hidden="true" className="size-4" />{lastId != null ? 'Resume lesson' : 'Start lesson'}
        </Link>
      )}
    </section>
  );
}

/** Up to 3 recommendations (Module 5); a failed request never blocks the dashboard. */
function Recommendations() {
  const [recs, setRecs] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let ignore = false;
    loadMyRecommendations().then((d) => { if (!ignore) setRecs(topRecommendations(d)); }).catch(() => { if (!ignore) setFailed(true); });
    return () => { ignore = true; };
  }, []);
  return (
    <section aria-labelledby="h-recs" className={card}>
      <h2 id="h-recs" className={`${cardHead} text-lg`}>Recommended for you</h2>
      {!recs && !failed && <div className="skeleton h-16" />}
      {recs?.length === 0 && <p className="text-sm text-muted-foreground">Nothing to revise right now. Recommendations appear when a score is low.</p>}
      {failed && <p className="text-sm text-muted-foreground">Your recommendations could not be loaded. Reload the page to try again.</p>}
      {recs?.length > 0 && (
        <ol className="space-y-3">
          {recs.map((r) => (
            <li key={r.recommendationId}>
              <Link to={recommendationLink(r)} className="group block">
                <span className="block text-sm font-semibold group-hover:text-primary">{ruleLabel(r.ruleCode)}: {r.topicTitle}</span>
                <span className="line-clamp-2 block text-sm text-muted-foreground">{r.reason}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** Ungraded topics of the first course, in order. The API has no due dates, so "upcoming" means not yet taken. */
function UpcomingAssessments({ subject, topics, progress }) {
  // Only topics that actually have an activity, otherwise the link opens an empty page.
  const [open, setOpen] = useState(null);
  const candidates = pendingAssessments(topics, progress, Infinity);
  const key = candidates.map((t) => t.topicId).join();
  useEffect(() => {
    let live = true;
    Promise.all(candidates.map((t) => loadActivities(t.topicId).then((a) => (a.some((x) => x.status !== 'Archived' && x.activityType !== 'Practice') ? t : null), () => t)))
      .then((found) => live && setOpen({ key, topics: found.filter(Boolean) }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by the topic ids
  }, [key]);
  // Until the answer for these topics is in, show the skeleton rather than a false "All caught up".
  const ready = topics && open?.key === key;
  const pending = (ready ? open.topics : []).filter((t) => candidates.some((c) => c.topicId === t.topicId)).slice(0, 3);
  return (
    <section aria-labelledby="h-upcoming" className={card}>
      <div className={cardHead}>
        <h2 id="h-upcoming" className="text-lg">Upcoming assessments</h2>
        <Link to="/learn/assessments" className={seeAll}>See all<ArrowRight aria-hidden="true" className="size-4" /></Link>
      </div>
      {!ready && <div className="skeleton h-16" />}
      {ready && pending.length === 0 && <p className="text-sm text-muted-foreground">All caught up in {subject?.title ?? 'this course'}.</p>}
      <ul className="space-y-2">
        {pending.map((t) => (
          <li key={t.topicId}>
            <Link to={`/learn/topics/${t.topicId}/activities`} className="flex items-center gap-2 text-sm hover:text-primary">
              <ClipboardCheck aria-hidden="true" className="size-4 shrink-0 text-mari-ink" />
              <span className="min-w-0 flex-1 truncate">{t.title}</span>
              <span className="text-xs text-muted-foreground">{subject?.title}</span>
            </Link>
          </li>
        ))}
      </ul>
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

/** First course topics and its first lesson; shared by the hero, Continue learning and Upcoming assessments. */
function useFirstCourse(subjectId) {
  const [course, setCourse] = useState({ topics: null, lesson: null });
  useEffect(() => {
    if (subjectId == null) return undefined;
    let ignore = false;
    loadCourse(subjectId)
      .then((topics) => { if (!ignore) setCourse({ topics, lesson: topics.find((t) => t.lessons.length)?.lessons[0] ?? null }); })
      .catch(() => { if (!ignore) setCourse({ topics: [], lesson: null }); }); // optional shortcuts: Courses still works
    return () => { ignore = true; };
  }, [subjectId]);
  return course;
}

/** Hero: greeting and the voice tutor. Opens the last (else first) lesson with the tutor pane up. */
function TalkToSynora({ lessonId, firstName }) {
  return (
    <section aria-labelledby="h-welcome" className="rise relative flex flex-col gap-5 overflow-hidden rounded-[var(--radius-card)] border border-border bg-card p-6 shadow-[var(--shadow-card)] sm:flex-row-reverse sm:items-center sm:p-8">
      <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-0 [mask-image:linear-gradient(110deg,black,transparent_60%)]" />
      <div className="relative min-w-0 flex-1">
        <h1 id="h-welcome" className="text-[2rem] leading-[1.05] sm:text-[2.75rem]">Welcome back{firstName && <>, <span className="text-primary">{firstName}</span></>}</h1>
        <p className="mt-2 max-w-md text-muted-foreground">
          <span className="font-semibold text-text">Talk to Synora</span>: ask about any lesson, by voice or text.
        </p>
        {lessonId != null && (
        <Link to={`/learn/lessons/${lessonId}`} state={{ tutor: true }} className="mt-5 inline-flex h-11 items-center gap-2 rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-[0_8px_18px_-8px_rgb(11_122_112/0.7)] hover:bg-primary-hover">
          <Mic aria-hidden="true" className="size-4" />Talk to Synora
        </Link>
        )}
      </div>
      <Orb size={72} className="relative sm:hidden" />
      <Orb size={128} className="relative hidden shrink-0 sm:block" />
    </section>
  );
}
