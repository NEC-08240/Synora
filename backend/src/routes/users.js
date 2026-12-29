import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query, queryOne } from '../db.js';
import { badRequest, notFound } from '../http.js';
import { idParam, validate } from '../validate.js';
import { requireRole } from '../auth/middleware.js';
import { publicUser } from '../auth/routes.js';
import { ROLE } from '../auth/roles.js';

export const usersRouter = Router();
usersRouter.use(requireRole(ROLE.ADMIN));

const ROLES = [ROLE.STUDENT, ROLE.FACULTY, ROLE.ADMIN];
const STATUSES = ['Active', 'Suspended', 'Archived'];
const BCRYPT_ROUNDS = 10;
const MIN_PASSWORD = 8;

const SELECT_USER = `
  SELECT u.UserId, u.Name, u.Email, u.Status, u.BatchId, u.CreatedAt, r.RoleName
    FROM dbo.Users u JOIN dbo.Roles r ON r.RoleId = u.RoleId`;

const toDto = (u) => ({ ...publicUser(u), status: u.Status, createdAt: u.CreatedAt });

function checkPassword(password) {
  if (password !== undefined && password.length < MIN_PASSWORD) {
    throw badRequest('Validation failed', { password: `must be at least ${MIN_PASSWORD} characters` });
  }
}

usersRouter.get('/', async (req, res) => {
  const rows = await query(`${SELECT_USER} ORDER BY u.UserId`);
  res.json({ users: rows.map(toDto) });
});

usersRouter.post('/', async (req, res) => {
  const body = validate(req.body, {
    name: { type: 'string', required: true, max: 100 },
    email: { type: 'string', required: true, max: 255 },
    password: { type: 'string', required: true, max: 200 },
    role: { type: 'enum', required: true, values: ROLES },
    batchId: { type: 'int', min: 1 },
  });
  checkPassword(body.password);
  if (!body.email.includes('@')) throw badRequest('Validation failed', { email: 'must be an email address' });
  // Locked decision: only students belong to a batch (Users.BatchId nullable; enforced by backend).
  if (body.role !== ROLE.STUDENT && body.batchId) {
    throw badRequest('Validation failed', { batchId: 'only students can belong to a batch' });
  }

  const hash = await bcrypt.hash(body.password, BCRYPT_ROUNDS);
  const inserted = await queryOne(
    `INSERT INTO dbo.Users (RoleId, BatchId, Name, Email, PasswordHash)
     OUTPUT INSERTED.UserId
     SELECT RoleId, @batchId, @name, @email, @hash FROM dbo.Roles WHERE RoleName = @role`,
    { batchId: body.batchId ?? null, name: body.name, email: body.email.toLowerCase(), hash, role: body.role },
  );
  const user = await queryOne(`${SELECT_USER} WHERE u.UserId = @id`, { id: inserted.UserId });
  res.status(201).json({ user: toDto(user) });
});

// Rows that only make sense for the user's current role. A role change is allowed only when there are none.
const HISTORY = `
  SELECT TOP 1 1 AS found FROM (
    SELECT StudentId AS UserId FROM dbo.Submissions
    UNION ALL SELECT GradedBy FROM dbo.Submissions
    UNION ALL SELECT StudentId FROM dbo.PracticeDrafts
    UNION ALL SELECT StudentId FROM dbo.LearningActivity
    UNION ALL SELECT StudentId FROM dbo.StudentProgress
    UNION ALL SELECT StudentId FROM dbo.Recommendations
    UNION ALL SELECT FacultyId FROM dbo.FacultyAssignments
    UNION ALL SELECT AssignedBy FROM dbo.FacultyAssignments
    UNION ALL SELECT CreatedBy FROM dbo.Activities
    UNION ALL SELECT CreatedBy FROM dbo.Topics
    UNION ALL SELECT CreatedBy FROM dbo.Batches
  ) h WHERE h.UserId = @id`;

usersRouter.patch('/:id', async (req, res) => {
  const id = idParam(req.params.id);
  const body = validate(req.body, {
    name: { type: 'string', max: 100 },
    role: { type: 'enum', values: ROLES },
    status: { type: 'enum', values: STATUSES },
    batchId: { type: 'int', min: 1 },
    password: { type: 'string', max: 200 },
  });
  checkPassword(body.password);
  const existing = await queryOne(`${SELECT_USER} WHERE u.UserId = @id`, { id });
  if (!existing) throw notFound('User not found');
  // Suspending yourself locks you out at once, possibly with no other admin to undo it.
  if (req.body.status && req.body.status !== 'Active' && Number(req.params.id) === req.user.UserId) {
    throw badRequest('You cannot deactivate your own account');
  }
  const role = body.role ?? existing.RoleName;
  const roleChanged = role !== existing.RoleName;
  if (roleChanged && id === req.user.UserId) throw badRequest('You cannot change your own role');
  if (roleChanged && (await queryOne(HISTORY, { id }))) {
    throw badRequest('This user already has coursework, allocations or authored content, so the role cannot change. Archive the account and create a new one instead.');
  }
  if (body.batchId && role !== ROLE.STUDENT) {
    throw badRequest('Validation failed', { batchId: 'only students can belong to a batch' });
  }
  const hash = body.password ? await bcrypt.hash(body.password, BCRYPT_ROUNDS) : null;
  // batchId: null clears the batch; only students keep one.
  const setBatch = Object.hasOwn(body, 'batchId') || role !== ROLE.STUDENT ? 1 : 0;
  await query(
    `UPDATE dbo.Users SET
        Name = COALESCE(@name, Name),
        Status = COALESCE(@status, Status),
        BatchId = CASE WHEN @setBatch = 1 THEN @batchId ELSE BatchId END,
        PasswordHash = COALESCE(@hash, PasswordHash),
        -- Untouched unless asked, so an overlapping name or password edit cannot undo a role change.
        RoleId = COALESCE((SELECT RoleId FROM dbo.Roles WHERE RoleName = @newRole), RoleId)
      WHERE UserId = @id`,
    { id, name: body.name ?? null, status: body.status ?? null, setBatch, batchId: body.batchId ?? null, hash, newRole: roleChanged ? role : null },
  );
  const user = await queryOne(`${SELECT_USER} WHERE u.UserId = @id`, { id });
  res.json({ user: toDto(user) });
});
