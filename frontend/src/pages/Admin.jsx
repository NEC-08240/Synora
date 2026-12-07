import { useEffect, useState } from 'react';
import Shell, { PageHeader, btn, card, input } from '../components/Shell.jsx';
import { errorText } from '../authoring.js';
import { ROLES, createAssignment, createBatch, createUser, deleteAssignment, loadAssignments, loadBatches, loadUsers, setBatchStatus, setUserStatus, toUserBody, validateBatch, validateUser } from '../admin.js';
import { api } from '../api.js';

const secondary = 'rounded-md border border-border px-3 py-1 text-sm hover:border-primary hover:text-primary disabled:opacity-50';
const label = 'mb-1 block text-sm font-medium';

/** Loads several sources once, with loading/error state and a setter for in-place updates. */
function useLoadAll(loaders) {
  const [state, setState] = useState({ data: null, error: '' });
  useEffect(() => {
    let ignore = false;
    Promise.all(loaders.map((l) => l()))
      .then((data) => { if (!ignore) setState({ data, error: '' }); })
      .catch((e) => { if (!ignore) setState({ data: null, error: errorText(e) }); });
    return () => { ignore = true; };
  }, []); // eslint-disable-line -- loaders are stable module functions
  return [state, (data) => setState({ data, error: '' })];
}

function Page({ title, state, children }) {
  return (
    <Shell title={title}>
      <PageHeader title={title} back={['/manage', 'Back to manage']} />
      {state.error && <p role="alert" className="alert">{state.error}</p>}
      {!state.data && !state.error && <p role="status" className="text-muted-foreground">Loading…</p>}
      {state.data && children}
    </Shell>
  );
}

/** aria-live status line plus alert. */
function Status({ msg }) {
  return (
    <div className="mt-3 min-h-6">
      <p role="status" aria-live="polite" className="text-sm text-muted-foreground">{msg.status}</p>
      {msg.error && <p role="alert" className="alert mt-2">{msg.error}</p>}
    </div>
  );
}

function Field({ id, name, error, children }) {
  return <div className="mb-4"><label htmlFor={id} className={label}>{name}</label>{children}{error && <p id={`${id}-err`} className="mt-1 text-sm text-error">{error}</p>}</div>;
}
const aria = (id, error) => ({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': error ? `${id}-err` : undefined });

/** Shared submit flow: validate, call, report. `run` resolves with a success message. */
function useAction() {
  const [msg, setMsg] = useState({ status: '', error: '' });
  const run = async (pending, fn) => {
    setMsg({ status: pending, error: '' });
    try { setMsg({ status: await fn(), error: '' }); return true; } catch (e) { setMsg({ status: '', error: errorText(e) }); return false; }
  };
  return [msg, run, setMsg];
}

const BLANK_USER = { name: '', email: '', password: '', role: 'Student', batchId: '' };

/** /manage/users : list, create, deactivate (Suspended) / reactivate. */
export function AdminUsers() {
  const [state, setData] = useLoadAll([loadUsers, loadBatches]);
  const [form, setForm] = useState(BLANK_USER);
  const [errors, setErrors] = useState({});
  const [msg, run, setMsg] = useAction();
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const [users, batches] = state.data ?? [];

  async function submit(e) {
    e.preventDefault();
    const errs = validateUser(form);
    setErrors(errs);
    if (Object.keys(errs).length) { setMsg({ status: '', error: 'Fix the highlighted fields.' }); return; }
    await run('Creating user…', async () => {
      const created = await createUser(toUserBody(form));
      setData([[created, ...users], batches]);
      setForm(BLANK_USER);
      return `Created ${created.name}.`;
    });
  }
  const toggle = (u) => run(`Updating ${u.name}…`, async () => {
    const next = u.status === 'Active' ? 'Suspended' : 'Active';
    const updated = await setUserStatus(u.userId, next);
    setData([users.map((x) => (x.userId === u.userId ? { ...x, status: updated.status } : x)), batches]);
    return `${u.name} is now ${updated.status}.`;
  });

  return (
    <Page title="Users" state={state}>
      <form onSubmit={submit} noValidate aria-labelledby="h-new-user" className={`${card} mb-6`}>
        <h2 id="h-new-user" className="mb-4 text-lg font-semibold">Add user</h2>
        <Field id="u-name" name="Name" error={errors.name}><input className={input} maxLength={100} value={form.name} onChange={set('name')} {...aria('u-name', errors.name)} /></Field>
        <Field id="u-email" name="Email" error={errors.email}><input className={input} type="email" maxLength={255} value={form.email} onChange={set('email')} {...aria('u-email', errors.email)} /></Field>
        <Field id="u-password" name="Password (min 8)" error={errors.password}><input className={input} type="password" autoComplete="new-password" value={form.password} onChange={set('password')} {...aria('u-password', errors.password)} /></Field>
        <Field id="u-role" name="Role"><select className={input} id="u-role" value={form.role} onChange={set('role')}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select></Field>
        {form.role === 'Student' && (
          <Field id="u-batch" name="Batch (optional)" error={errors.batchId}>
            <select className={input} value={form.batchId} onChange={set('batchId')} {...aria('u-batch', errors.batchId)}>
              <option value="">No batch</option>
              {batches?.filter((b) => b.status === 'Active').map((b) => <option key={b.batchId} value={b.batchId}>{b.name} ({b.academicYear})</option>)}
            </select>
          </Field>
        )}
        <button className={btn} type="submit">Create user</button>
      </form>
      <Status msg={msg} />
      {users?.length === 0 && <p role="status" className="text-muted-foreground">No users yet.</p>}
      {users?.length > 0 && (
        <section aria-labelledby="h-users" tabIndex={0} className={`${card} overflow-x-auto`}>
          <h2 id="h-users" className="sr-only">Users</h2>
          <table className="w-full text-left text-sm">
            <thead className="text-muted-foreground [&_th]:font-medium"><tr>
              <th scope="col" className="py-2 pr-4">Name</th><th scope="col" className="py-2 pr-4">Email</th><th scope="col" className="py-2 pr-4">Role</th>
              <th scope="col" className="py-2 pr-4">Status</th><th scope="col" className="py-2">Action</th>
            </tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.userId} className="border-t border-border">
                  <th scope="row" className="py-3 pr-4 font-medium">{u.name}</th>
                  <td className="py-3 pr-4">{u.email}</td><td className="py-3 pr-4">{u.role}</td><td className="py-3 pr-4">{u.status}</td>
                  <td className="py-3">
                    {u.status !== 'Archived' && (
                      <button className={secondary} onClick={() => toggle(u)} aria-label={`${u.status === 'Active' ? 'Deactivate' : 'Reactivate'} ${u.name}`}>
                        {u.status === 'Active' ? 'Deactivate' : 'Reactivate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </Page>
  );
}

/** /manage/batches : list with student counts, create, archive / reactivate. */
export function AdminBatches() {
  const [state, setData] = useLoadAll([loadBatches]);
  const [form, setForm] = useState({ name: '', academicYear: '' });
  const [errors, setErrors] = useState({});
  const [msg, run, setMsg] = useAction();
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const batches = state.data?.[0];

  async function submit(e) {
    e.preventDefault();
    const errs = validateBatch(form);
    setErrors(errs);
    if (Object.keys(errs).length) { setMsg({ status: '', error: 'Fix the highlighted fields.' }); return; }
    await run('Creating batch…', async () => {
      const created = await createBatch({ name: form.name.trim(), academicYear: form.academicYear.trim() });
      setData([[created, ...batches]]);
      setForm({ name: '', academicYear: '' });
      return `Created ${created.name}.`;
    });
  }
  const toggle = (b) => run(`Updating ${b.name}…`, async () => {
    const updated = await setBatchStatus(b.batchId, b.status === 'Active' ? 'Archived' : 'Active');
    setData([batches.map((x) => (x.batchId === b.batchId ? { ...x, status: updated.status } : x))]);
    return `${b.name} is now ${updated.status}.`;
  });

  return (
    <Page title="Batches" state={state}>
      <form onSubmit={submit} noValidate aria-labelledby="h-new-batch" className={`${card} mb-6`}>
        <h2 id="h-new-batch" className="mb-4 text-lg font-semibold">Add batch</h2>
        <Field id="b-name" name="Name" error={errors.name}><input className={input} maxLength={100} value={form.name} onChange={set('name')} {...aria('b-name', errors.name)} /></Field>
        <Field id="b-year" name="Academic year" error={errors.academicYear}><input className={input} maxLength={20} value={form.academicYear} onChange={set('academicYear')} {...aria('b-year', errors.academicYear)} /></Field>
        <button className={btn} type="submit">Create batch</button>
      </form>
      <Status msg={msg} />
      {batches?.length === 0 && <p role="status" className="text-muted-foreground">No batches yet.</p>}
      {batches?.length > 0 && (
        <section aria-labelledby="h-batches" tabIndex={0} className={`${card} overflow-x-auto`}>
          <h2 id="h-batches" className="sr-only">Batches</h2>
          <table className="w-full text-left text-sm">
            <thead className="text-muted-foreground [&_th]:font-medium"><tr>
              <th scope="col" className="py-2 pr-4">Batch</th><th scope="col" className="py-2 pr-4">Year</th><th scope="col" className="py-2 pr-4">Students</th>
              <th scope="col" className="py-2 pr-4">Status</th><th scope="col" className="py-2">Action</th>
            </tr></thead>
            <tbody>
              {batches.map((b) => (
                <tr key={b.batchId} className="border-t border-border">
                  <th scope="row" className="py-3 pr-4 font-medium">{b.name}</th>
                  <td className="py-3 pr-4">{b.academicYear}</td><td className="py-3 pr-4">{b.studentCount}</td><td className="py-3 pr-4">{b.status}</td>
                  <td className="py-3"><button className={secondary} onClick={() => toggle(b)} aria-label={`${b.status === 'Active' ? 'Archive' : 'Reactivate'} ${b.name}`}>{b.status === 'Active' ? 'Archive' : 'Reactivate'}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </Page>
  );
}

const loadSubjects = () => api('GET', '/subjects').then((d) => d.subjects);

/** /manage/assignments : faculty-subject-batch assignments, create and remove. */
export function AdminAssignments() {
  const [state, setData] = useLoadAll([loadAssignments, loadBatches, loadSubjects, loadUsers]);
  const [form, setForm] = useState({ batchId: '', subjectId: '', facultyId: '' });
  const [errors, setErrors] = useState({});
  const [msg, run, setMsg] = useAction();
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const [assignments, batches, subjects, users] = state.data ?? [];
  const faculty = users?.filter((u) => u.role === 'Faculty' && u.status === 'Active');
  const fields = [['batchId', 'Batch', batches?.filter((b) => b.status === 'Active').map((b) => [b.batchId, b.name])],
    ['subjectId', 'Subject', subjects?.map((s) => [s.subjectId, s.title])], ['facultyId', 'Faculty', faculty?.map((u) => [u.userId, u.name])]];

  async function submit(e) {
    e.preventDefault();
    const errs = Object.fromEntries(fields.filter(([k]) => !form[k]).map(([k, n]) => [k, `Choose a ${n.toLowerCase()}.`]));
    setErrors(errs);
    if (Object.keys(errs).length) { setMsg({ status: '', error: 'Fix the highlighted fields.' }); return; }
    await run('Assigning…', async () => {
      await createAssignment({ batchId: Number(form.batchId), subjectId: Number(form.subjectId), facultyId: Number(form.facultyId) });
      setData([await loadAssignments(), batches, subjects, users]); // POST returns no joined names, so refetch
      setForm({ batchId: '', subjectId: '', facultyId: '' });
      return 'Assignment saved.';
    });
  }
  const remove = (a) => run('Removing…', async () => {
    await deleteAssignment(a.assignmentId);
    setData([assignments.filter((x) => x.assignmentId !== a.assignmentId), batches, subjects, users]);
    return 'Assignment removed.';
  });

  return (
    <Page title="Assignments" state={state}>
      <form onSubmit={submit} noValidate aria-labelledby="h-new-asg" className={`${card} mb-6`}>
        <h2 id="h-new-asg" className="mb-4 text-lg font-semibold">Assign faculty to a subject and batch</h2>
        {fields.map(([k, name, opts]) => (
          <Field key={k} id={`a-${k}`} name={name} error={errors[k]}>
            <select className={input} value={form[k]} onChange={set(k)} {...aria(`a-${k}`, errors[k])}>
              <option value="">Choose…</option>
              {opts?.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
            </select>
          </Field>
        ))}
        <button className={btn} type="submit">Assign</button>
      </form>
      <Status msg={msg} />
      {assignments?.length === 0 && <p role="status" className="text-muted-foreground">No assignments yet.</p>}
      {assignments?.length > 0 && (
        <section aria-labelledby="h-asg" tabIndex={0} className={`${card} overflow-x-auto`}>
          <h2 id="h-asg" className="sr-only">Assignments</h2>
          <table className="w-full text-left text-sm">
            <thead className="text-muted-foreground [&_th]:font-medium"><tr>
              <th scope="col" className="py-2 pr-4">Batch</th><th scope="col" className="py-2 pr-4">Subject</th><th scope="col" className="py-2 pr-4">Faculty</th><th scope="col" className="py-2">Action</th>
            </tr></thead>
            <tbody>
              {assignments.map((a) => (
                <tr key={a.assignmentId} className="border-t border-border">
                  <th scope="row" className="py-3 pr-4 font-medium">{a.batchName}</th><td className="py-3 pr-4">{a.subjectTitle}</td><td className="py-3 pr-4">{a.facultyName}</td>
                  <td className="py-3"><button className={secondary} onClick={() => remove(a)} aria-label={`Remove ${a.facultyName} from ${a.subjectTitle} for ${a.batchName}`}>Remove</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </Page>
  );
}
