import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadUsers, createUser, setUserStatus, loadBatches, createBatch, setBatchStatus, loadAssignments, createAssignment, deleteAssignment, validateUser, validateBatch, toUserBody, toUserEdit, matchUsers } from '../src/admin.js';

const reply = (status, body) => {
  const calls = [];
  globalThis.fetch = async (url, init) => { calls.push({ url, init }); return { ok: status < 400, status, text: async () => (body === undefined ? '' : JSON.stringify(body)) }; };
  return calls;
};

test('loaders unwrap their list keys', async () => {
  reply(200, { users: [{ userId: 1 }] });
  assert.deepEqual(await loadUsers(), [{ userId: 1 }]);
  reply(200, { batches: [{ batchId: 2 }] });
  assert.deepEqual(await loadBatches(), [{ batchId: 2 }]);
  reply(200, { assignments: [] });
  assert.deepEqual(await loadAssignments(), []);
});

test('createUser POSTs the body; setUserStatus PATCHes status only', async () => {
  let calls = reply(201, { user: { userId: 5 } });
  assert.deepEqual(await createUser({ name: 'A' }), { userId: 5 });
  assert.equal(calls[0].url, '/api/v1/users');
  assert.equal(calls[0].init.method, 'POST');
  calls = reply(200, { user: { status: 'Suspended' } });
  await setUserStatus(5, 'Suspended');
  assert.equal(calls[0].url, '/api/v1/users/5');
  assert.equal(calls[0].init.body, '{"status":"Suspended"}');
});

test('batch create and status, assignment create and delete', async () => {
  let calls = reply(201, { batch: { batchId: 1 } });
  await createBatch({ name: 'B', academicYear: '2026' });
  assert.equal(calls[0].url, '/api/v1/batches');
  calls = reply(200, { batch: {} });
  await setBatchStatus(1, 'Archived');
  assert.equal(calls[0].init.method, 'PATCH');
  calls = reply(201, { assignment: { assignmentId: 3 } });
  assert.deepEqual(await createAssignment({ batchId: 1, subjectId: 2, facultyId: 3 }), { assignmentId: 3 });
  calls = reply(204);
  await deleteAssignment(3);
  assert.equal(calls[0].url, '/api/v1/assignments/3');
  assert.equal(calls[0].init.method, 'DELETE');
});

test('validateUser mirrors server rules', () => {
  const ok = { name: 'Ann', email: 'a@x.io', password: 'longenough', role: 'Student', batchId: '' };
  assert.deepEqual(validateUser(ok), {});
  const bad = validateUser({ name: ' ', email: 'nope', password: 'short', role: 'Faculty', batchId: '3' });
  assert.deepEqual(Object.keys(bad).sort(), ['batchId', 'email', 'name', 'password']);
  assert.ok(validateUser({ ...ok, batchId: '0' }).batchId);
});

test('toUserBody trims, drops empty batch, and keeps batch for students only', () => {
  const f = { name: ' Ann ', email: ' a@x.io ', password: 'longenough', role: 'Student', batchId: '4' };
  assert.deepEqual(toUserBody(f), { name: 'Ann', email: 'a@x.io', password: 'longenough', role: 'Student', batchId: 4 });
  assert.equal('batchId' in toUserBody({ ...f, batchId: '' }), false);
});

test('validateBatch requires name and year within limits', () => {
  assert.deepEqual(validateBatch({ name: 'B1', academicYear: '2026-27' }), {});
  assert.deepEqual(Object.keys(validateBatch({ name: '', academicYear: 'x'.repeat(21) })).sort(), ['academicYear', 'name']);
});

test('toUserEdit keeps the password when blank and sends batch only for students', () => {
  assert.deepEqual(toUserEdit({ name: ' A ', role: 'Student', batchId: '', password: '' }), { name: 'A', role: 'Student', batchId: null });
  assert.deepEqual(toUserEdit({ name: 'B', role: 'Faculty', batchId: '', password: 'longenough' }), { name: 'B', role: 'Faculty', password: 'longenough' });
});

test('user search matches name, email or role, ignoring case', () => {
  const users = [{ name: 'Priya Nair', email: 'faculty@synora.local', role: 'Faculty' }, { name: 'Arjun Menon', email: 'student@synora.local', role: 'Student' }];
  assert.deepEqual(matchUsers(users, ' PRIYA ').map((u) => u.name), ['Priya Nair']);
  assert.deepEqual(matchUsers(users, 'student').map((u) => u.name), ['Arjun Menon']);
  assert.equal(matchUsers(users, '').length, 2);
});
