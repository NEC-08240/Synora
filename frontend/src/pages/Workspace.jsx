import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { api, safeUrl } from '../api.js';
import { ArrowRight, ChevronRight } from 'lucide-react';
import Shell from '../components/Shell.jsx';
import PracticePanel from '../components/PracticePanel.jsx';
import TutorPanel from '../components/TutorPanel.jsx';
import { useAuth } from '../auth.jsx';
import { renderLessonMarkdown, youtubeFrame, youtubeId } from '../lessonMarkdown.js';

const TABS = ['Theory', 'Objectives', 'Resources'];
const PANES = ['Lesson', 'Practice', 'Tutor'];

/** Visible pane below lg (one at a time, full height); every pane shows at lg and up. */
const paneClass = (active, name) => `${active === name ? 'flex' : 'hidden'} min-h-0 flex-1 flex-col lg:flex lg:flex-none`;

/** SCR-03 Interactive Learning Workspace: content | practice | AI tutor. */
/** Staff open the same page at /manage/lessons/:id/preview: faculty get all three panes, the admin the lesson only. */
export default function Workspace() {
  const { lessonId } = useParams();
  // Keyed by lesson so switching lessons remounts all state (lesson, tab, editor) instead of carrying it over.
  return <WorkspaceLesson key={lessonId} lessonId={lessonId} />;
}

/** Trail: Courses / subject / lesson n of m as segments (teal done, marigold here), then the next step. */
function LessonNav({ lesson, preview }) {
  const [lessons, setLessons] = useState(undefined); // undefined = loading, null = failed
  useEffect(() => {
    if (preview) return undefined;
    let ignore = false;
    api('GET', `/topics/${lesson.topicId}/lessons`)
      .then((d) => { if (!ignore) setLessons(d.lessons); })
      .catch(() => { if (!ignore) setLessons(null); }); // optional shortcut: the hub still works
    return () => { ignore = true; };
  }, [preview, lesson.topicId, lesson.lessonId]);
  const i = lessons ? lessons.findIndex((l) => l.lessonId === lesson.lessonId) : -1;
  const next = lessons === undefined ? undefined : (i >= 0 ? lessons[i + 1] : undefined) ?? null;
  const link = 'inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-primary hover:bg-primary-soft';
  if (preview) {
    return (
      <nav aria-label="Lesson navigation" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border px-4 py-2.5 text-sm">
        <Link to={`/manage/topics/${lesson.topicId}/lessons`} className={link}>Back to lessons</Link>
        <span className="text-muted-foreground">Preview of the student view</span>
      </nav>
    );
  }
  return (
    <nav aria-label="Lesson navigation" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border px-4 py-2.5 text-sm">
      <ol className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
        <li><Link to="/learn/courses" className="hover:text-foreground">Courses</Link></li>
        {lesson.subjectTitle && <li className="flex min-w-0 items-center gap-1.5"><ChevronRight aria-hidden="true" className="size-3.5 shrink-0" />{lesson.subjectId != null ? <Link to={`/learn/courses/${lesson.subjectId}`} className="truncate hover:text-foreground">{lesson.subjectTitle}</Link> : <span className="truncate">{lesson.subjectTitle}</span>}</li>}
      </ol>
      {i >= 0 && lessons.length > 1 && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <span aria-hidden="true" className="flex gap-1">
            {lessons.map((l, n) => <span key={l.lessonId} className={`h-1.5 w-5 rounded-full ${n < i ? 'bg-primary' : n === i ? 'bg-mari' : 'bg-muted'}`} />)}
          </span>
          Lesson {i + 1} of {lessons.length}
        </p>
      )}
      <span className="ml-auto">
        {next && <Link to={`/learn/lessons/${next.lessonId}`} className={link}>Next lesson: {next.title}<ArrowRight aria-hidden="true" className="size-4" /></Link>}
        {next === null && <Link to={`/learn/topics/${lesson.topicId}/activities`} className={link}>Done? Try the topic assessments<ArrowRight aria-hidden="true" className="size-4" /></Link>}
      </span>
    </nav>
  );
}

function WorkspaceLesson({ lessonId }) {
  const editorRef = useRef('');
  const [lesson, setLesson] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('Theory');
  // The hub's "Talk to Synora" opens a lesson with the tutor pane up and focused.
  const location = useLocation();
  const openTutor = location.state?.tutor === true;
  const [pane, setPane] = useState(openTutor ? 'Tutor' : 'Lesson');
  const preview = location.pathname.startsWith('/manage/');
  const { user } = useAuth();
  const panes = user?.role === 'Administrator' ? ['Lesson'] : PANES;

  useEffect(() => {
    let ignore = false;
    api('GET', `/lessons/${lessonId}`)
      .then((d) => {
        if (ignore) return;
        setLesson(d.lesson);
      })
      .catch((e) => { if (!ignore) setError(e.status === 404 ? 'This lesson is not available. Go back to the hub and pick another.' : e.message); });
    return () => { ignore = true; };
  }, [lessonId]);

  if (error) {
    return (
      <Shell title="Workspace">
        <p role="alert" className="alert">{error}</p>
        <Link to={preview ? '/manage' : '/learn'} className="mt-4 inline-block text-primary">{preview ? 'Back to manage' : 'Back to the hub'}</Link>
      </Shell>
    );
  }
  if (!lesson) return <Shell title="Workspace"><p role="status" className="text-muted-foreground">Loading…</p></Shell>;

  return (
    <Shell title={lesson.title} full>
      <div className={`flex h-full min-h-0 flex-col lg:grid ${panes.length > 1 ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,0.8fr)]' : 'lg:grid-cols-1'} lg:gap-3 lg:p-3`}>
        {/* One h1 that stays in the outline whichever pane or tab is showing (the visible title below repeats it). */}
        <h1 className="sr-only">{lesson.title}</h1>
        <section id="pane-Lesson" role="tabpanel" aria-labelledby="pane-tab-Lesson" className={`${paneClass(pane, 'Lesson')} bg-card lg:overflow-hidden lg:rounded-[var(--radius-card)] lg:border lg:border-border lg:shadow-[var(--shadow-card)]`} aria-label="Lesson content">
          <LessonNav lesson={lesson} preview={preview} />
          <div role="tablist" aria-label="Lesson sections" className="mx-4 mt-3 inline-flex w-fit gap-1 rounded-lg bg-muted p-[3px]">
            {TABS.map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={`rounded-md px-3 py-1 text-sm font-medium ${tab === t ? 'bg-card text-foreground shadow-[var(--shadow-card)]' : 'text-muted-foreground hover:text-foreground'}`}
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
                    {youtubeId(r.url) && <div className="mt-2">{youtubeFrame(youtubeId(r.url), r.title)}</div>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
        {panes.length > 1 && <>
          <div id="pane-Practice" role="tabpanel" aria-labelledby="pane-tab-Practice" className={`${paneClass(pane, 'Practice')} bg-card lg:overflow-hidden lg:rounded-[var(--radius-card)] lg:border lg:border-border lg:shadow-[var(--shadow-card)]`}>
            <PracticePanel saveKey={`synora.code.${user.userId}.${lesson.lessonId}`} lesson={lesson} onContext={(text) => { editorRef.current = text; }} />
          </div>
          <div id="pane-Tutor" role="tabpanel" aria-labelledby="pane-tab-Tutor" className={`${paneClass(pane, 'Tutor')} bg-card lg:overflow-hidden lg:rounded-[var(--radius-card)] lg:border lg:border-border lg:shadow-[var(--shadow-card)]`}>
            <TutorPanel key={lessonId} lessonId={Number(lessonId)} lessonTitle={lesson.title} focusOnMount={openTutor} contextRef={editorRef} />
          </div>
        </>}
        {/* Below lg the three panes become full-height tabs (bottom bar, after the panes in DOM and on screen); at lg and up they sit side by side. */}
        <div role="tablist" aria-label="Lesson panes" className={`${panes.length > 1 ? 'flex' : 'hidden'} border-t border-border bg-card lg:hidden`}>
          {panes.map((p) => (
            <button
              key={p}
              role="tab"
              id={`pane-tab-${p}`}
              aria-selected={pane === p}
              aria-controls={`pane-${p}`}
              onClick={() => setPane(p)}
              className={`flex-1 py-3 text-sm ${pane === p ? 'border-t-2 border-mari font-semibold text-foreground' : 'border-t-2 border-transparent text-muted-foreground hover:text-foreground'}`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>
    </Shell>
  );
}
