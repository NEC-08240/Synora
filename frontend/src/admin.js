import { api } from './api.js';

// SCR-07 admin helpers. Shapes and limits follow docs/technical/api.md (users, batches, assignments).
export const ROLES = ['Student', 'Faculty', 'Administrator'];

export const loadUsers = () => api('GET', '/users').then((d) => d.users);
export const createUser = (body) => api('POST', '/users', body).then((d) => d.user);
export const setUserStatus = (id, status) => api('PATCH', `/users/${encodeURIComponent(id)}`, { status }).then((d) => d.user);

export const loadBatches = () => api('GET', '/batches').then((d) => d.batches);
export const createBatch = (body) => api('POST', '/batches', body).then((d) => d.batch);
export const setBatchStatus = (id, status) => api('PATCH', `/batches/${encodeURIComponent(id)}`, { status }).then((d) => d.batch);

export const loadAssignments = () => api('GET', '/assignments').then((d) => d.assignments);
export const createAssignment = (body) => api('POST', '/assignments', body).then((d) => d.assignment);
export const updateAssignment = (id, body) => api('PATCH', `/assignments/${encodeURIComponent(id)}`, body);
export const deleteAssignment = (id) => api('DELETE', `/assignments/${encodeURIComponent(id)}`);

/** Returns { field: message }; empty object when valid. */
export function validateUser(f) {
  const e = {};
  if (!f.name.trim() || f.name.trim().length > 100) e.name = 'Enter a name of up to 100 characters.';
  if (!f.email.trim().includes('@') || f.email.trim().length > 255) e.email = 'Enter a valid email address.';
  if (f.password.length < 8 || f.password.length > 200) e.password = 'Password must be 8 to 200 characters.';
  if (f.role === 'Student' && f.batchId !== '' && !(Number.isInteger(Number(f.batchId)) && Number(f.batchId) >= 1)) e.batchId = 'Choose a batch.';
  if (f.role !== 'Student' && f.batchId !== '') e.batchId = 'Only students belong to a batch.';
  return e;
}

/** Edit: blank password keeps the current one; only students have a batch (null clears it). */
export const toUserEdit = (f) => ({
  name: f.name.trim(),
  role: f.role,
  ...(f.role === 'Student' && { batchId: f.batchId === '' ? null : Number(f.batchId) }),
  ...(f.password && { password: f.password }),
});

export const updateUser = (id, body) => api('PATCH', `/users/${id}`, body).then((d) => d.user);

export const toUserBody = (f) => ({
  name: f.name.trim(), email: f.email.trim(), password: f.password, role: f.role,
  ...(f.role === 'Student' && f.batchId !== '' ? { batchId: Number(f.batchId) } : {}),
});

export function validateBatch(f) {
  const e = {};
  if (!f.name.trim() || f.name.trim().length > 100) e.name = 'Enter a name of up to 100 characters.';
  if (!f.academicYear.trim() || f.academicYear.trim().length > 20) e.academicYear = 'Enter an academic year of up to 20 characters.';
  return e;
}

/** Case-insensitive filter over name, email and role. */
export const matchUsers = (users, search) => {
  const q = search.trim().toLowerCase();
  return q ? users.filter((u) => `${u.name} ${u.email} ${u.role}`.toLowerCase().includes(q)) : users;
};
