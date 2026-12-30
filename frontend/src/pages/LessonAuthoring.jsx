import { useEffect, useState, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import Shell, { input } from '../components/Shell.jsx';
import { ListState, Panel, StaffHeader, StatusBadge, useLoad } from '../components/staff.jsx';
import { Button } from '@/components/ui/button';
import { useAuth } from '../auth.jsx';
import { addResource, errorText, loadLesson, loadLessons, MAX_TITLE, nextOrder, removeResource, saveLesson, saveResource } from '../authoring.js';

const CRUMBS = [['/manage', 'Overview']];
const RESOURCE_TYPES = ['Link', 'Video', 'Image'];
const Labelled = ({ label, children }) => <label className="block text-sm font-medium">{label}<div className="mt-1">{children}</div></label>;

/** /manage/topics/:topicId/lessons : faculty write and publish lessons; administrators read only. */
export default function TopicLessons() {
  const { topicId } = useParams();
  const faculty = useAuth().user?.role === 'Faculty';
  const { data, error, reload } = useLoad(() => loadLessons(topicId), topicId);
  const [editing, setEditing] = useState(null); // lessonId, 'new' or null
  const unsaved = useRef(false);
  const open = (id) => {
    if (id === editing || (unsaved.current && !window.confirm('Close without saving your changes?'))) return;
    unsaved.current = false;
    setEditing(id);
  };

  return (
    <Shell title="Lessons">
      <StaffHeader
        title="Lessons"
        crumbs={CRUMBS}
        actions={<>
          <Link className="text-sm text-primary underline" to={`/manage/topics/${topicId}/activities`}>Activities</Link>
          {faculty && data && <Button onClick={() => open('new')}>New lesson</Button>}
        </>}
      >
        {faculty ? 'Write lessons for this topic. Students see only published ones.' : 'Read-only: faculty write lessons.'}
      </StaffHeader>
      <Panel id="h-lessons" title={data ? `Lessons (${data.length})` : 'Lessons'}>
        <ListState data={data} error={error} onRetry={reload} loading="Loading lessons" empty="This topic has no lessons yet." />
        {data?.length > 0 && (
          <ul className="divide-y divide-border">
            {data.map((l) => (
              <li key={l.lessonId} className="flex items-center justify-between gap-3 px-5 py-3">
                <span className="font-medium">{l.title}</span>
                <span className="flex items-center gap-3">
                  <StatusBadge status={l.status} />
                  <Link className="text-sm text-primary underline" to={`/manage/lessons/${l.lessonId}/preview`} aria-label={`Preview ${l.title}`}>Preview</Link>
                  {faculty && <Button variant="outline" size="sm" onClick={() => open(l.lessonId)} aria-label={`Edit ${l.title}`}>Edit</Button>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {faculty && data && editing !== null && (
        <LessonForm
          key={editing}
          topicId={topicId}
          lessonId={editing === 'new' ? null : editing}
          order={nextOrder(data)}
          unsaved={unsaved}
          onSaved={(lesson) => { setEditing(lesson.lessonId); reload(); }}
          onClose={() => { unsaved.current = false; setEditing(null); }}
        />
      )}
    </Shell>
  );
}

function LessonForm({ topicId, lessonId, order, unsaved, onSaved, onClose }) {
  const [form, setForm] = useState(lessonId ? null : { title: '', objectives: '', contentBody: '', status: 'Draft' });
  const [resources, setResources] = useState([]);
  const [editRes, setEditRes] = useState(null); // resource being edited
  const [message, setMessage] = useState({ text: '', error: '' });
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  useEffect(() => { unsaved.current = dirty; }, [dirty, unsaved]);
  const close = () => { if (!dirty || window.confirm('Close without saving your changes?')) onClose(); };

  useEffect(() => {
    if (!lessonId || form) return;
    loadLesson(lessonId).then(
      (l) => {
        setForm({ title: l.title, objectives: l.objectives ?? '', contentBody: l.contentBody ?? '', status: l.status });
        setResources(l.resources);
      },
      (e) => setMessage({ text: '', error: errorText(e) }),
    );
  }, [lessonId, form]);

  const run = async (action, done) => {
    setBusy(true);
    setMessage({ text: '', error: '' });
    try {
      await action();
      setMessage({ text: done, error: '' });
    } catch (e) {
      setMessage({ text: '', error: errorText(e) });
    } finally {
      setBusy(false);
    }
  };
  const set = (name) => (e) => { setDirty(true); setForm({ ...form, [name]: e.target.value }); };

  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      const saved = await saveLesson({ topicId, lessonId }, { ...form, ...(!lessonId && { orderIndex: order }) });
      setDirty(false);
      onSaved(saved);
    }, 'Saved.');
  };
  const attach = (e) => {
    e.preventDefault();
    const el = e.currentTarget;
    const { resourceType, title, url } = Object.fromEntries(new FormData(el));
    run(async () => {
      if (editRes) {
        const saved = await saveResource(lessonId, editRes.resourceId, { resourceType, title, url });
        setResources(resources.map((r) => (r.resourceId === saved.resourceId ? saved : r)));
        setEditRes(null);
      } else {
        const added = await addResource(lessonId, { resourceType, title, url, orderIndex: nextOrder(resources) });
        setResources([...resources, added]);
      }
      el.reset();
    }, editRes ? 'Resource saved.' : 'Resource added.');
  };
  const remove = (r) => {
    if (!window.confirm(`Delete "${r.title}"? This cannot be undone.`)) return;
    run(async () => {
      await removeResource(lessonId, r.resourceId);
      setResources(resources.filter((x) => x.resourceId !== r.resourceId));
      if (editRes?.resourceId === r.resourceId) setEditRes(null);
    }, 'Resource deleted.');
  };

  return (
    <Panel id="h-editor" className="mt-6" title={lessonId ? 'Edit lesson' : 'New lesson'} action={<Button variant="ghost" size="sm" onClick={close}>Close</Button>}>
      <div className="space-y-4 px-5 py-4">
        {form && (
          <form className="space-y-3" onSubmit={submit}>
            <Labelled label="Title"><input className={input} required maxLength={MAX_TITLE} value={form.title} onChange={set('title')} /></Labelled>
            <Labelled label="Objectives"><textarea className={input} rows={3} maxLength={4000} value={form.objectives} onChange={set('objectives')} /></Labelled>
            <Labelled label="Content (Markdown, code in ``` blocks)"><textarea className={`${input} font-mono`} rows={16} maxLength={200000} value={form.contentBody} onChange={set('contentBody')} /></Labelled>
            <Labelled label="Status">
              <select className={input} value={form.status} onChange={set('status')}>
                <option>Draft</option><option>Published</option><option>Archived</option>
              </select>
            </Labelled>
            <Button type="submit" disabled={busy}>Save lesson</Button>
          </form>
        )}
        {lessonId && form && (
          <form key={editRes?.resourceId ?? 'new'} className="space-y-3 border-t border-border pt-4" onSubmit={attach}>
            <h3 className="text-sm font-semibold">Images, videos and links</h3>
            <ul className="text-sm">{resources.map((r) => <li key={r.resourceId}>{r.resourceType}: <a className="underline" href={r.url} target="_blank" rel="noreferrer">{r.title}</a>{' '}
              <Button type="button" variant="ghost" size="sm" disabled={busy} aria-label={`Edit ${r.title}`} onClick={() => setEditRes(r)}>Edit</Button>
              <Button type="button" variant="ghost" size="sm" disabled={busy} aria-label={`Delete ${r.title}`} onClick={() => remove(r)}>Delete</Button>
            </li>)}</ul>
            <Labelled label="Type"><select className={input} name="resourceType" defaultValue={editRes?.resourceType}>{RESOURCE_TYPES.map((t) => <option key={t}>{t}</option>)}</select></Labelled>
            <Labelled label="Resource title"><input className={input} name="title" required maxLength={MAX_TITLE} defaultValue={editRes?.title} /></Labelled>
            <Labelled label="Address (https://...)"><input className={input} name="url" type="url" required defaultValue={editRes?.url} /></Labelled>
            <Button type="submit" variant="outline" disabled={busy}>{editRes ? 'Save resource' : 'Add resource'}</Button>
            {editRes && <Button type="button" variant="ghost" onClick={() => setEditRes(null)}>Cancel edit</Button>}
          </form>
        )}
        <p role="status" aria-live="polite" className="text-sm text-muted-foreground">{message.text}</p>
        {message.error && <p role="alert" className="alert">{message.error}</p>}
      </div>
    </Panel>
  );
}
