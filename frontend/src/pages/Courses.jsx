import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import * as m from 'motion/react-m';
import { ArrowRight, Check, ClipboardCheck, Play } from 'lucide-react';
import Shell, { PageHeader, Skeleton, card } from '../components/Shell.jsx';
import Bar from '../components/Bar.jsx';
import { badgeFor, loadCourse, loadSubjects, trailStops } from '../courses.js';
import { loadMyProgress, pctText, subjectProgress } from '../progress.js';

/** Badge tints per course card (decorative; the title carries the meaning). Text colours keep AA on their tint. */
const TONES = ['bg-primary-soft text-primary-ink', 'bg-mari-soft text-mari-ink', 'bg-muted text-foreground'];

/** Progress rows for the signed-in student; null while loading, false if the request fails. */
function useMyProgress() {
  const [progress, setProgress] = useState(null);
  useEffect(() => {
    let ignore = false;
    loadMyProgress().then((d) => { if (!ignore) setProgress(d); }).catch(() => { if (!ignore) setProgress(false); });
    return () => { ignore = true; };
  }, []);
  return progress;
}

/** SCR-02 Courses: the student's allocated subjects with progress. */
export function CourseList() {
  const [subjects, setSubjects] = useState(null);
  const [error, setError] = useState('');
  const progress = useMyProgress();
  useEffect(() => {
    let ignore = false;
    loadSubjects().then((s) => { if (!ignore) setSubjects(s); }).catch((e) => { if (!ignore) setError(e.message); });
    return () => { ignore = true; };
  }, []);

  return (
    <Shell title="Courses">
      <PageHeader title="Courses">Pick a course to see its topics, lessons and assessments.</PageHeader>
      {error && <p role="alert" className="alert">{error}</p>}
      {!subjects && !error && <Skeleton className="h-44" />}
      {subjects?.length === 0 && <p className="text-muted-foreground">No subjects are assigned to your batch yet. Ask your faculty or administrator to add them, then reload.</p>}
      <ul className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(17rem,1fr))]">
        {subjects?.map((s, i) => (
          <m.li key={s.subjectId} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 26, delay: Math.min(i, 6) * 0.05 }}>
            <CourseCard subject={s} tone={TONES[i % TONES.length]} progress={progress} />
          </m.li>
        ))}
      </ul>
    </Shell>
  );
}

function CourseCard({ subject, tone, progress }) {
  const { graded, pct } = subjectProgress(progress, subject.subjectId);
  return (
    <Link to={`/learn/courses/${subject.subjectId}`} className={`${card} lift flex h-full flex-col gap-4`}>
      <span className="flex items-center justify-between">
        <span aria-hidden="true" className={`flex h-11 w-11 items-center justify-center rounded-xl font-display text-sm font-bold ${tone}`}>{badgeFor(subject)}</span>
        <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">{subject.topicCount} topics</span>
      </span>
      <span className="flex-1">
        <span className="block font-display text-lg font-semibold">{subject.title}</span>
        <span className="mt-1 block text-sm text-muted-foreground">{subject.description}</span>
      </span>
      <span>
        <span className="mb-1.5 flex justify-between text-xs text-muted-foreground">
          <span>{progress === false ? 'Progress unavailable' : graded ? `${graded} of ${subject.topicCount} topics graded` : 'Not started'}</span>
          {pct !== null && <span className="font-medium tabular-nums text-text">{pctText(pct)}</span>}
        </span>
        <Bar value={pct ?? 0} label={`${subject.title}: ${pct === null ? 'no graded topics yet' : pctText(pct)}`} />
      </span>
    </Link>
  );
}

/** SCR-02 Course detail: topics as a course-map trail (done / now / next), each with its lessons and assessments. */
export function CourseDetail() {
  const { subjectId } = useParams();
  const [subject, setSubject] = useState(null);
  const [topics, setTopics] = useState(null);
  const [error, setError] = useState('');
  const progress = useMyProgress();
  useEffect(() => {
    let ignore = false;
    loadSubjects().then((s) => { if (!ignore) setSubject(s.find((x) => String(x.subjectId) === subjectId) ?? false); }).catch(() => {});
    loadCourse(subjectId).then((t) => { if (!ignore) setTopics(t); }).catch((e) => { if (!ignore) setError(e.status === 404 ? 'This course is not available.' : e.message); });
    return () => { ignore = true; };
  }, [subjectId]);

  const stops = progress ? trailStops(topics, progress) : (topics ?? []).map((t) => ({ ...t, stop: 'next' }));
  const { pct } = subjectProgress(progress, subjectId);
  const title = subject ? subject.title : 'Course';
  return (
    <Shell title={title}>
      <PageHeader title={title} back={['/learn/courses', 'All courses']}>{subject?.description}</PageHeader>
      {error && <p role="alert" className="alert">{error}</p>}
      {progress === false && <p role="alert" className="alert">Your progress could not be loaded. Reload the page to try again.</p>}
      {!topics && !error && <Skeleton rows={1} className="h-64" />}
      {topics?.length === 0 && <p className="text-muted-foreground">No topics in this course yet. Check back soon.</p>}
      {topics?.length > 0 && (
        <section aria-labelledby="h-trail" className={`${card} p-6 sm:p-8`}>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Your trail</p>
              <h2 id="h-trail" className="text-xl">{topics.length} {topics.length === 1 ? 'topic' : 'topics'}</h2>
            </div>
            <div className="w-full max-w-xs">
              <p className="mb-1.5 text-right text-xs text-muted-foreground">{pct === null ? 'No graded topics yet' : `Average ${pctText(pct)}`}</p>
              <Bar value={pct ?? 0} label={`Course progress: ${pct === null ? 'no graded topics yet' : pctText(pct)}`} />
            </div>
          </div>
          <ol className="relative space-y-6 before:absolute before:bottom-4 before:left-[17px] before:top-4 before:w-0.5 before:bg-border">
            {stops.map((t, i) => <TopicStop key={t.topicId} topic={t} n={i + 1} />)}
          </ol>
        </section>
      )}
    </Shell>
  );
}

const NODE = {
  done: 'bg-primary text-primary-foreground',
  now: 'bg-mari text-foreground ring-4 ring-mari-soft',
  next: 'bg-card text-muted-foreground ring-1 ring-input-border ring-inset',
};
const STATE_TEXT = { done: 'Graded', now: 'Up next', next: 'Not started' };

function TopicStop({ topic, n }) {
  return (
    <li className="relative flex gap-4">
      <span aria-hidden="true" className={`relative z-10 flex size-9 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold shadow-[0_0_0_4px_var(--color-card)] ${NODE[topic.stop]}`}>
        {topic.stop === 'done' ? <Check className="size-4" /> : String(n).padStart(2, '0')}
      </span>
      <div className="min-w-0 flex-1 pt-1">
        <h3 className="text-base font-semibold">{topic.title} <span className="ml-1 rounded-full bg-muted px-2 py-0.5 align-middle text-xs font-medium text-muted-foreground">{STATE_TEXT[topic.stop]}</span></h3>
        <ul className="mt-2 space-y-1">
          {topic.lessons.map((l) => (
            <li key={l.lessonId}>
              <Link to={`/learn/lessons/${l.lessonId}`} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary"><Play aria-hidden="true" className="size-3.5" />{l.title}</Link>
            </li>
          ))}
          {topic.lessonsFailed && <li role="alert" className="alert">Could not load the lessons for this topic. Reload the page to retry.</li>}
          {!topic.lessonsFailed && topic.lessons.length === 0 && <li className="text-xs text-muted-foreground">No lessons here yet. Check back soon.</li>}
        </ul>
        <Link to={`/learn/topics/${topic.topicId}/activities`} className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
          <ClipboardCheck aria-hidden="true" className="size-4" />Assessments<span className="sr-only"> for {topic.title}</span><ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </li>
  );
}
