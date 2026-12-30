import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import Shell from '../components/Shell.jsx';
import { EmptyState, ErrorState, Panel, RowsSkeleton, StaffHeader, StatusBadge } from '../components/staff.jsx';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { errorText } from '../authoring.js';
import { ROLES, createAssignment, createBatch, createUser, deleteAssignment, updateAssignment, loadAssignments, loadBatches, loadUsers, setBatchStatus, setUserStatus, toUserEdit, updateUser, toUserBody, validateBatch, validateUser, matchUsers } from '../admin.js';
import { api } from '../api.js';

const CRUMBS = [['/manage', 'Overview']];
const NONE = 'none'; // Radix Select items cannot use "" as a value

/** Loads several sources once, with loading/error state and a setter for in-place updates. */
function useLoadAll(loaders) {
  const [state, setState] = useState({ data: null, error: '' });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let ignore = false;
    setState({ data: null, error: '' });
    Promise.all(loaders.map((l) => l()))
      .then((data) => { if (!ignore) setState({ data, error: '' }); })
      .catch((e) => { if (!ignore) setState({ data: null, error: errorText(e) }); });
    return () => { ignore = true; };
  }, [tick]); // eslint-disable-line -- loaders are stable module functions
  return [state, (data) => setState({ data, error: '' }), () => setTick((t) => t + 1)];
}

/** Page frame: header with the create button, a status line, then the table panel or its loading/error state. */
function Page({ title, intro, state, reload, msg, add, children }) {
  return (
    <Shell title={title}>
      <StaffHeader title={title} crumbs={CRUMBS} actions={state.data && add}>{intro}</StaffHeader>
      <Status msg={msg} />
      <Panel id="h-list" title={title}>
        {state.error && <ErrorState error={state.error} onRetry={reload} />}
        {!state.data && !state.error && <RowsSkeleton label={`Loading ${title.toLowerCase()}`} />}
        {state.data && children}
      </Panel>
    </Shell>
  );
}

/** aria-live status line plus alert. */
function Status({ msg }) {
  return (
    <div className={msg.status || msg.error ? 'mb-3' : ''}>
      <p role="status" aria-live="polite" className={msg.status ? 'alert alert-success' : 'sr-only'}>{msg.status}</p>
      {msg.error && <p role="alert" className="alert">{msg.error}</p>}
    </div>
  );
}

function Field({ id, name, error, children }) {
  return <div className="grid gap-1.5"><Label htmlFor={id}>{name}</Label>{children}{error && <p id={`${id}-err`} className="text-sm text-error">{error}</p>}</div>;
}
const aria = (id, error) => ({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': error ? `${id}-err` : undefined });

/** shadcn Select over [value, text] pairs; "" maps to the placeholder or the NONE item. */
function Choice({ id, error, value, onChange, options, placeholder, noneText }) {
  return (
    <Select value={value === '' && noneText ? NONE : String(value)} onValueChange={(v) => onChange(v === NONE ? '' : v)}>
      <SelectTrigger className="w-full bg-card" {...aria(id, error)}><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>
        {noneText && <SelectItem value={NONE}>{noneText}</SelectItem>}
        {options?.map(([v, text]) => <SelectItem key={v} value={String(v)}>{text}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

/** Side sheet holding a create form; the form is kept, only visibility changes. */
function FormSheet({ open, onOpenChange, title, description, msg, children }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="gap-0 overflow-y-auto">
        <SheetHeader className="border-b border-border px-5 py-4">
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        <div className="p-5">
          {msg.error && <p role="alert" className="alert mb-4">{msg.error}</p>}
          {children}
        </div>
      </SheetContent>
    </Sheet>
  );
}

const AddButton = ({ onClick, children }) => <Button size="sm" onClick={onClick}><Plus aria-hidden="true" />{children}</Button>;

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
  const [state, setData, reload] = useLoadAll([loadUsers, loadBatches]);
  const [form, setForm] = useState(BLANK_USER);
  const [errors, setErrors] = useState({});
  const [open, setOpen] = useState(false);
  const [msg, run, setMsg] = useAction();
  const [edit, setEdit] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const setVal = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const setEditVal = (k) => (v) => setEdit((f) => ({ ...f, [k]: v }));
  const [users, batches] = state.data ?? [];
  const [search, setSearch] = useState('');
  const found = matchUsers(users ?? [], search);

  async function submit(e) {
    e.preventDefault();
    const errs = validateUser(form);
    setErrors(errs);
    if (Object.keys(errs).length) { setMsg({ status: '', error: 'Fix the highlighted fields.' }); return; }
    const ok = await run('Creating user…', async () => {
      const created = await createUser(toUserBody(form));
      setData([[created, ...users], batches]);
      setForm(BLANK_USER);
      return `Created ${created.name}.`;
    });
    if (ok) setOpen(false);
  }
  async function saveEdit(e) {
    e.preventDefault();
    const { name, batchId: batchError, password } = validateUser({ ...edit, password: edit.password || 'unchanged' });
    setErrors({ name, batchId: batchError, password });
    if (name || batchError || password) { setMsg({ status: '', error: 'Fix the highlighted fields.' }); return; }
    const ok = await run('Saving…', async () => {
      const updated = await updateUser(edit.userId, toUserEdit(edit));
      setData([users.map((x) => (x.userId === updated.userId ? updated : x)), batches]);
      return `Saved ${updated.name}.`;
    });
    if (ok) setEdit(null);
  }
  const startEdit = (u) => { setMsg({ status: '', error: '' }); setErrors({}); setEdit({ ...u, batchId: u.batchId ?? '', password: '' }); };
  const toggle = (u) => run(`Updating ${u.name}…`, async () => {
    const next = u.status === 'Active' ? 'Suspended' : 'Active';
    if (next === 'Suspended' && !window.confirm(`Deactivate ${u.name}? They are signed out at once.`)) return;
    const updated = await setUserStatus(u.userId, next);
    setData([users.map((x) => (x.userId === u.userId ? { ...x, status: updated.status } : x)), batches]);
    return `${u.name} is now ${updated.status}.`;
  });

  return (
    <Page title="Users" intro="Accounts for students, faculty and administrators." state={state} reload={reload} msg={open || edit ? { status: '', error: '' } : msg}
      add={<AddButton onClick={() => { setErrors({}); setMsg({ status: '', error: '' }); setOpen(true); }}>Add user</AddButton>}>
      <FormSheet open={open} onOpenChange={setOpen} title="Add user" description="The user signs in with this email and password." msg={msg}>
        <form onSubmit={submit} noValidate aria-label="Add user" className="grid gap-4">
          <Field id="u-name" name="Name" error={errors.name}><Input className="bg-card" maxLength={100} value={form.name} onChange={set('name')} {...aria('u-name', errors.name)} /></Field>
          <Field id="u-email" name="Email" error={errors.email}><Input className="bg-card" type="email" maxLength={255} value={form.email} onChange={set('email')} {...aria('u-email', errors.email)} /></Field>
          <Field id="u-password" name="Password (min 8)" error={errors.password}><Input className="bg-card" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} {...aria('u-password', errors.password)} /></Field>
          <Field id="u-role" name="Role"><Choice id="u-role" value={form.role} onChange={setVal('role')} options={ROLES.map((r) => [r, r])} /></Field>
          {form.role === 'Student' && (
            <Field id="u-batch" name="Batch (optional)" error={errors.batchId}>
              <Choice id="u-batch" error={errors.batchId} value={form.batchId} onChange={setVal('batchId')} noneText="No batch"
                options={batches?.filter((b) => b.status === 'Active').map((b) => [b.batchId, `${b.name} (${b.academicYear})`])} />
            </Field>
          )}
          <Button type="submit" className="mt-2">Create user</Button>
        </form>
      </FormSheet>
      <FormSheet open={Boolean(edit)} onOpenChange={(o) => { if (!o) setEdit(null); }} title="Edit user" description={edit?.email ?? ''} msg={msg}>
        {edit && (
          <form onSubmit={saveEdit} noValidate aria-label="Edit user" className="grid gap-4">
            <Field id="e-name" name="Name" error={errors.name}><Input className="bg-card" maxLength={100} value={edit.name} onChange={(e) => setEditVal('name')(e.target.value)} {...aria('e-name', errors.name)} /></Field>
            <Field id="e-role" name="Role"><Choice id="e-role" value={edit.role} onChange={setEditVal('role')} options={ROLES.map((r) => [r, r])} /></Field>
            {edit.role === 'Student' && (
              <Field id="e-batch" name="Batch" error={errors.batchId}>
                <Choice id="e-batch" error={errors.batchId} value={edit.batchId} onChange={setEditVal('batchId')} noneText="No batch"
                  options={batches?.filter((b) => b.status === 'Active' || b.batchId === edit.batchId).map((b) => [b.batchId, `${b.name} (${b.academicYear})`])} />
              </Field>
            )}
            <Field id="e-password" name="New password (optional)" error={errors.password}><Input className="bg-card" type="password" autoComplete="new-password" value={edit.password} onChange={(e) => setEditVal('password')(e.target.value)} {...aria('e-password', errors.password)} /></Field>
            <Button type="submit" className="mt-2">Save changes</Button>
          </form>
        )}
      </FormSheet>
      {users?.length === 0 && <EmptyState title="No users yet.">Add the first account with the button above.</EmptyState>}
      {users?.length > 0 && (
        <Input type="search" className="mx-5 mb-3 max-w-sm" aria-label="Search users" placeholder="Search by name, email or role" value={search} onChange={(e) => setSearch(e.target.value)} />
      )}
      {users?.length > 0 && found.length === 0 && <p role="status" className="mx-5 mb-4 text-sm text-muted-foreground">No users match that search.</p>}
      {found.length > 0 && (
        <Table label="Users">
          <TableHeader><TableRow>
            <TableHead scope="col">Name</TableHead><TableHead scope="col" className="hidden sm:table-cell">Email</TableHead><TableHead scope="col">Role</TableHead>
            <TableHead scope="col">Status</TableHead><TableHead scope="col" className="text-right">Action</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {found.map((u) => (
              <TableRow key={u.userId}>
                <TableCell as="th" scope="row" className="font-medium whitespace-nowrap">{u.name}</TableCell>
                <TableCell className="hidden text-muted-foreground sm:table-cell">{u.email}</TableCell><TableCell>{u.role}</TableCell><TableCell><StatusBadge status={u.status} /></TableCell>
                <TableCell className="text-right">
                  <Button variant="outline" size="sm" className="mr-2" onClick={() => startEdit(u)} aria-label={`Edit ${u.name}`}>Edit</Button>
                  {u.status !== 'Archived' && (
                    <Button variant="outline" size="sm" onClick={() => toggle(u)} aria-label={`${u.status === 'Active' ? 'Deactivate' : 'Reactivate'} ${u.name}`}>
                      {u.status === 'Active' ? 'Deactivate' : 'Reactivate'}
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Page>
  );
}

/** /manage/batches : list with student counts, create, archive / reactivate. */
export function AdminBatches() {
  const [state, setData, reload] = useLoadAll([loadBatches]);
  const [form, setForm] = useState({ name: '', academicYear: '' });
  const [errors, setErrors] = useState({});
  const [open, setOpen] = useState(false);
  const [msg, run, setMsg] = useAction();
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const batches = state.data?.[0];

  async function submit(e) {
    e.preventDefault();
    const errs = validateBatch(form);
    setErrors(errs);
    if (Object.keys(errs).length) { setMsg({ status: '', error: 'Fix the highlighted fields.' }); return; }
    const ok = await run('Creating batch…', async () => {
      const created = await createBatch({ name: form.name.trim(), academicYear: form.academicYear.trim() });
      setData([[created, ...batches]]);
      setForm({ name: '', academicYear: '' });
      return `Created ${created.name}.`;
    });
    if (ok) setOpen(false);
  }
  const toggle = (b) => run(`Updating ${b.name}…`, async () => {
    if (b.status === 'Active' && !window.confirm(`Archive the batch ${b.name}?`)) return;
    const updated = await setBatchStatus(b.batchId, b.status === 'Active' ? 'Archived' : 'Active');
    setData([batches.map((x) => (x.batchId === b.batchId ? { ...x, status: updated.status } : x))]);
    return `${b.name} is now ${updated.status}.`;
  });

  return (
    <Page title="Batches" intro="Student cohorts by academic year." state={state} reload={reload} msg={open ? { status: '', error: '' } : msg}
      add={<AddButton onClick={() => { setMsg({ status: '', error: '' }); setOpen(true); }}>Add batch</AddButton>}>
      <FormSheet open={open} onOpenChange={setOpen} title="Add batch" description="Students can be placed in a batch once it exists." msg={msg}>
        <form onSubmit={submit} noValidate aria-label="Add batch" className="grid gap-4">
          <Field id="b-name" name="Name" error={errors.name}><Input className="bg-card" maxLength={100} value={form.name} onChange={set('name')} {...aria('b-name', errors.name)} /></Field>
          <Field id="b-year" name="Academic year" error={errors.academicYear}><Input className="bg-card" maxLength={20} value={form.academicYear} onChange={set('academicYear')} {...aria('b-year', errors.academicYear)} /></Field>
          <Button type="submit" className="mt-2">Create batch</Button>
        </form>
      </FormSheet>
      {batches?.length === 0 && <EmptyState title="No batches yet.">Add the first batch with the button above.</EmptyState>}
      {batches?.length > 0 && (
        <Table label="Batches">
          <TableHeader><TableRow>
            <TableHead scope="col">Batch</TableHead><TableHead scope="col">Year</TableHead><TableHead scope="col" className="text-right">Students</TableHead>
            <TableHead scope="col">Status</TableHead><TableHead scope="col" className="text-right">Action</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {batches.map((b) => (
              <TableRow key={b.batchId}>
                <TableCell as="th" scope="row" className="font-medium whitespace-nowrap">{b.name}</TableCell>
                <TableCell>{b.academicYear}</TableCell><TableCell className="text-right tabular-nums">{b.studentCount}</TableCell><TableCell><StatusBadge status={b.status} /></TableCell>
                <TableCell className="text-right"><Button variant="outline" size="sm" onClick={() => toggle(b)} aria-label={`${b.status === 'Active' ? 'Archive' : 'Reactivate'} ${b.name}`}>{b.status === 'Active' ? 'Archive' : 'Reactivate'}</Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Page>
  );
}

const loadSubjects = () => api('GET', '/subjects').then((d) => d.subjects);

/** /manage/assignments : faculty-subject-batch assignments, create and remove. */
export function AdminAssignments() {
  const [state, setData, reload] = useLoadAll([loadAssignments, loadBatches, loadSubjects, loadUsers]);
  const [form, setForm] = useState({ batchId: '', subjectId: '', facultyId: '' });
  const [errors, setErrors] = useState({});
  const [open, setOpen] = useState(false);
  const [msg, run, setMsg] = useAction();
  const setVal = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const [assignments, batches, subjects, users] = state.data ?? [];
  const faculty = users?.filter((u) => u.role === 'Faculty' && u.status === 'Active');
  const fields = [['batchId', 'Batch', batches?.filter((b) => b.status === 'Active').map((b) => [b.batchId, b.name])],
    ['subjectId', 'Subject', subjects?.map((s) => [s.subjectId, s.title])], ['facultyId', 'Faculty', faculty?.map((u) => [u.userId, u.name])]];

  async function submit(e) {
    e.preventDefault();
    const errs = Object.fromEntries(fields.filter(([k]) => !form[k]).map(([k, n]) => [k, `Choose a ${n.toLowerCase()}.`]));
    setErrors(errs);
    if (Object.keys(errs).length) { setMsg({ status: '', error: 'Fix the highlighted fields.' }); return; }
    const ok = await run('Assigning…', async () => {
      await createAssignment({ batchId: Number(form.batchId), subjectId: Number(form.subjectId), facultyId: Number(form.facultyId) });
      setData([await loadAssignments(), batches, subjects, users]); // POST returns no joined names, so refetch
      setForm({ batchId: '', subjectId: '', facultyId: '' });
      return 'Assignment saved.';
    });
    if (ok) setOpen(false);
  }
  const changeFaculty = (a, facultyId) => run('Saving…', async () => {
    const name = faculty.find((u) => u.userId === facultyId)?.name;
    if (!window.confirm(`Give ${a.subjectTitle} for ${a.batchName} to ${name}?`)) return;
    await updateAssignment(a.assignmentId, { facultyId });
    setData([await loadAssignments(), batches, subjects, users]);
    return 'Faculty changed.';
  });
  const remove = (a) => run('Removing…', async () => {
    if (!window.confirm(`Remove ${a.facultyName} from ${a.subjectTitle} for ${a.batchName}?`)) return;
    await deleteAssignment(a.assignmentId);
    setData([assignments.filter((x) => x.assignmentId !== a.assignmentId), batches, subjects, users]);
    return 'Assignment removed.';
  });

  return (
    <Page title="Assignments" intro="Which faculty member teaches each subject to each batch." state={state} reload={reload} msg={open ? { status: '', error: '' } : msg}
      add={<AddButton onClick={() => { setMsg({ status: '', error: '' }); setOpen(true); }}>Assign faculty</AddButton>}>
      <FormSheet open={open} onOpenChange={setOpen} title="Assign faculty" description="Assign a faculty member to a subject and batch." msg={msg}>
        <form onSubmit={submit} noValidate aria-label="Assign faculty" className="grid gap-4">
          {fields.map(([k, name, opts]) => (
            <Field key={k} id={`a-${k}`} name={name} error={errors[k]}>
              <Choice id={`a-${k}`} error={errors[k]} value={form[k]} onChange={setVal(k)} options={opts} placeholder="Choose…" />
            </Field>
          ))}
          <Button type="submit" className="mt-2">Assign</Button>
        </form>
      </FormSheet>
      {assignments?.length === 0 && <EmptyState title="No assignments yet.">Assign a faculty member with the button above.</EmptyState>}
      {assignments?.length > 0 && (
        <Table label="Assignments">
          <TableHeader><TableRow>
            <TableHead scope="col">Batch</TableHead><TableHead scope="col">Subject</TableHead><TableHead scope="col">Faculty</TableHead><TableHead scope="col" className="text-right">Action</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {assignments.map((a) => (
              <TableRow key={a.assignmentId}>
                <TableCell as="th" scope="row" className="font-medium whitespace-nowrap">{a.batchName}</TableCell><TableCell>{a.subjectTitle}</TableCell><TableCell>
                  <select aria-label={`Faculty for ${a.subjectTitle}, ${a.batchName}`} value={a.facultyId} onChange={(e) => changeFaculty(a, Number(e.target.value))} className="h-9 rounded-md border border-border bg-card px-2">
                    {!faculty.some((u) => u.userId === a.facultyId) && <option value={a.facultyId}>{a.facultyName}</option>}
                    {faculty.map((u) => <option key={u.userId} value={u.userId}>{u.name}</option>)}
                  </select>
                </TableCell>
                <TableCell className="text-right"><Button variant="outline" size="sm" onClick={() => remove(a)} aria-label={`Remove ${a.facultyName} from ${a.subjectTitle} for ${a.batchName}`}>Remove</Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Page>
  );
}
