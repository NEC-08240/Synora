import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { api, safeUrl } from '../api.js';
import Shell from '../components/Shell.jsx';
import PracticePanel from '../components/PracticePanel.jsx';
import TutorPanel from '../components/TutorPanel.jsx';
import { renderLessonMarkdown } from '../lessonMarkdown.js';
import { useAuth } from '../auth.jsx';
import { lastLessonKey } from '../uiState.js';

const TABS = ['Theory', 'Objectives', 'Resources'];
const PANES = ['Lesson', 'Practice', 'Tutor'];

/** Visible pane below lg (one at a time, full height); every pane shows at lg and up. */
const paneClass = (active, name) => `${active === name ? 'flex' : 'hidden'} min-h-0 flex-1 flex-col lg:flex lg:flex-none`;

/** SCR-03 Interactive Learning Workspace: content | practice | AI tutor. */
export default function Workspace() {
  const { lessonId } = useParams();
  // Keyed by lesson so switching lessons remounts all state (lesson, tab, editor) instead of carrying it over.
  return <WorkspaceLesson key={lessonId} lessonId={lessonId} />;
}

/** Back to the hub plus a next step: the next lesson in the topic, or the topic assessments after the last one. */
function LessonNav({ lesson }) {
  const [next, setNext] = useState(undefined); // undefined = loading, null = last lesson
  useEffect(() => {
    let ignore = false;
    api('GET', `/topics/${lesson.topicId}/lessons`)
      .then((d) => {
        const i = d.lessons.findIndex((l) => l.lessonId === lesson.lessonId);
        if (!ignore) setNext(d.lessons[i + 1] ?? null);
      })
      .catch(() => { if (!ignore) setNext(null); }); // optional shortcut: the hub still works
    return () => { ignore = true; };
  }, [lesson.topicId, lesson.lessonId]);
  const link = 'rounded-full px-2.5 py-1 font-medium text-primary hover:bg-primary-soft';
  return (
    <nav aria-label="Lesson navigation" className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-b border-border px-3 py-2 text-sm">
      <Link to="/learn" className={link}>Back to the hub</Link>
      {next && <Link to={`/learn/lessons/${next.lessonId}`} className={link}>Next lesson: {next.title}</Link>}
      {next === null && <Link to={`/learn/topics/${lesson.topicId}/activities`} className={link}>Done? Try the topic assessments</Link>}
    </nav>
  );
}

function WorkspaceLesson({ lessonId }) {
  const [lesson, setLesson] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('Theory');
  // The hub's "Talk to Synora" opens a lesson with the tutor pane up and focused.
  const openTutor = useLocation().state?.tutor === true;
  const [pane, setPane] = useState(openTutor ? 'Tutor' : 'Lesson');
  const { user } = useAuth();

  useEffect(() => {
    let ignore = false;
    api('GET', `/lessons/${lessonId}`)
      .then((d) => {
        if (ignore) return;
        setLesson(d.lesson);
        try { localStorage.setItem(lastLessonKey(user?.userId), String(d.lesson.lessonId)); } catch { /* storage off: the hub falls back to the first lesson */ }
      })
      .catch((e) => { if (!ignore) setError(e.status === 404 ? 'This lesson is not available. Go back to the hub and pick another.' : e.message); });
    return () => { ignore = true; };
  }, [lessonId, user?.userId]);

  if (error) {
    return (
      <Shell title="Workspace">
        <p role="alert" className="alert">{error}</p>
        <Link to="/learn" className="mt-4 inline-block text-primary">Back to the hub</Link>
      </Shell>
    );
  }
  if (!lesson) return <Shell title="Workspace"><p role="status" className="text-muted-foreground">Loading…</p></Shell>;

  return (
    <Shell title={lesson.title} full>
      <div className="flex h-full min-h-0 flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,0.8fr)] lg:gap-2 lg:p-2">
        {/* One h1 that stays in the outline whichever pane or tab is showing (the visible title below repeats it). */}
        <h1 className="sr-only">{lesson.title}</h1>
        {/* Below lg the three panes become full-height tabs; at lg and up they sit side by side. */}
        <div role="tablist" aria-label="Lesson panes" className="flex border-b border-border bg-surface lg:hidden">
          {PANES.map((p) => (
            <button
              key={p}
              role="tab"
              id={`pane-tab-${p}`}
              aria-selected={pane === p}
              aria-controls={`pane-${p}`}
              onClick={() => setPane(p)}
              className={`flex-1 py-3 text-sm ${pane === p ? 'border-b-2 border-primary font-semibold text-primary' : 'border-b-2 border-transparent text-muted-foreground hover:text-text'}`}
            >
              {p}
            </button>
          ))}
        </div>
        <section id="pane-Lesson" role="tabpanel" aria-labelledby="pane-tab-Lesson" className={`${paneClass(pane, 'Lesson')} bg-surface lg:overflow-hidden lg:rounded-2xl lg:shadow-[var(--shadow-card)]`} aria-label="Lesson content">
          <LessonNav lesson={lesson} />
          <div role="tablist" className="flex gap-2 border-b border-border px-5">
            {TABS.map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={`px-1 py-3 text-sm ${tab === t ? 'border-b-2 border-primary font-semibold text-primary' : 'border-b-2 border-transparent text-muted-foreground hover:text-text'}`}
              >
                {t}
              </button>
            ))}
          </div>
          {/* Scrollable region must be keyboard reachable (axe scrollable-region-focusable). */}
          <div role="tabpanel" tabIndex={0} aria-label={tab} className="min-h-0 flex-1 overflow-auto px-6 py-6">
            {tab === 'Theory' && (
              <>
                <p aria-hidden="true" className="mb-5 max-w-[68ch] font-display text-[1.75rem] font-semibold leading-tight tracking-tight">{lesson.title}</p>
                {/* Markdown rendered to React elements, never HTML: content is faculty-authored but still untrusted. */}
                <div className="max-w-[68ch] text-[15px] leading-7">{renderLessonMarkdown(lesson.contentBody, { title: lesson.title })}</div>
              </>
            )}
            {tab === 'Objectives' && (
              <div className="whitespace-pre-wrap text-sm leading-relaxed">{lesson.objectives || 'No objectives listed.'}</div>
            )}
            {tab === 'Resources' && (
              <ul className="space-y-2 text-sm">
                {lesson.resources.length === 0 && <li className="text-muted-foreground">No extra resources for this lesson.</li>}
                {lesson.resources.map((r) => (
                  <li key={r.resourceId}>
                    <span className="mr-2 text-xs text-muted-foreground">{r.resourceType}</span>
                    {safeUrl(r.url)
                      ? <a href={safeUrl(r.url)} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{r.title}</a>
                      : r.title}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
        <div id="pane-Practice" role="tabpanel" aria-labelledby="pane-tab-Practice" className={`${paneClass(pane, 'Practice')} bg-surface lg:overflow-hidden lg:rounded-2xl lg:shadow-[var(--shadow-card)]`}>
          <PracticePanel lesson={lesson} />
        </div>
        <div id="pane-Tutor" role="tabpanel" aria-labelledby="pane-tab-Tutor" className={`${paneClass(pane, 'Tutor')} bg-surface lg:overflow-hidden lg:rounded-2xl lg:shadow-[var(--shadow-card)]`}>
          <TutorPanel key={lessonId} lessonId={Number(lessonId)} lessonTitle={lesson.title} focusOnMount={openTutor} />
        </div>
      </div>
    </Shell>
  );
}
