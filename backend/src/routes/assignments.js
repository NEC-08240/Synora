import { Router } from 'express';
import { query, queryOne } from '../db.js';
import { badRequest, conflict, notFound } from '../http.js';
import { idParam, validate } from '../validate.js';
import { requireRole } from '../auth/middleware.js';

/** FacultyAssignments: which faculty member teaches which subject to which batch (UNIQUE BatchId+SubjectId). */
export const assignmentsRouter = Router();

const SELECT = `
  SELECT fa.AssignmentId, fa.BatchId, b.Name AS BatchName, fa.SubjectId, s.Title AS SubjectTitle,
         fa.FacultyId, f.Name AS FacultyName, fa.AssignedBy, fa.AssignedAt
    FROM dbo.FacultyAssignments fa
    JOIN dbo.Batches b ON b.BatchId = fa.BatchId
    JOIN dbo.Subjects s ON s.SubjectId = fa.SubjectId
    JOIN dbo.Users f ON f.UserId = fa.FacultyId`;

const toDto = (a) => ({
  assignmentId: a.AssignmentId,
  batchId: a.BatchId,
  batchName: a.BatchName,
  subjectId: a.SubjectId,
  subjectTitle: a.SubjectTitle,
  facultyId: a.FacultyId,
  facultyName: a.FacultyName,
  assignedBy: a.AssignedBy,
  assignedAt: a.AssignedAt,
});

// Admin sees all; faculty sees only their own allocations.
assignmentsRouter.get('/', requireRole('Administrator', 'Faculty'), async (req, res) => {
  const mine = req.user.RoleName === 'Faculty';
  const rows = await query(`${SELECT} ${mine ? 'WHERE fa.FacultyId = @me' : ''} ORDER BY b.Name, s.Title`, {
    me: req.user.UserId,
  });
  res.json({ assignments: rows.map(toDto) });
});

async function assertActiveFaculty(id) {
  const faculty = await queryOne(
    `SELECT u.UserId FROM dbo.Users u JOIN dbo.Roles r ON r.RoleId = u.RoleId
      WHERE u.UserId = @id AND r.RoleName = N'Faculty' AND u.Status = N'Active'`,
    { id },
  );
  if (!faculty) throw badRequest('Validation failed', { facultyId: 'must be an active Faculty user' });
}

assignmentsRouter.post('/', requireRole('Administrator'), async (req, res) => {
  const body = validate(req.body, {
    batchId: { type: 'int', required: true, min: 1 },
    subjectId: { type: 'int', required: true, min: 1 },
    facultyId: { type: 'int', required: true, min: 1 },
  });
  await assertActiveFaculty(body.facultyId);
  const inserted = await queryOne(
    `INSERT INTO dbo.FacultyAssignments (BatchId, SubjectId, FacultyId, AssignedBy) OUTPUT INSERTED.AssignmentId
     VALUES (@batchId, @subjectId, @facultyId, @by)`,
    { ...body, by: req.user.UserId },
  );
  const row = await queryOne(`${SELECT} WHERE fa.AssignmentId = @id`, { id: inserted.AssignmentId });
  res.status(201).json({ assignment: toDto(row) });
});

assignmentsRouter.patch('/:id', requireRole('Administrator'), async (req, res) => {
  const id = idParam(req.params.id);
  const { facultyId } = validate(req.body, { facultyId: { type: 'int', required: true, min: 1 } });
  await assertActiveFaculty(facultyId);
  const rows = await query(
    `UPDATE dbo.FacultyAssignments SET FacultyId = @facultyId, AssignedBy = @by, AssignedAt = SYSUTCDATETIME()
     OUTPUT INSERTED.AssignmentId WHERE AssignmentId = @id`,
    { id, facultyId, by: req.user.UserId },
  );
  if (!rows.length) throw notFound('Assignment not found');
  res.json({ assignment: toDto(await queryOne(`${SELECT} WHERE fa.AssignmentId = @id`, { id })) });
});

assignmentsRouter.delete('/:id', requireRole('Administrator'), async (req, res) => {
  const id = idParam(req.params.id);
  // Students reach their past work through the allocation, so one with submissions is reassigned, not removed (FR4.7).
  const rows = await query(
    `DELETE fa OUTPUT DELETED.AssignmentId FROM dbo.FacultyAssignments fa
      WHERE fa.AssignmentId = @id AND NOT EXISTS (
        SELECT 1 FROM dbo.Submissions s JOIN dbo.Users u ON u.UserId = s.StudentId
          JOIN dbo.Activities a ON a.ActivityId = s.ActivityId JOIN dbo.Topics t ON t.TopicId = a.TopicId
         WHERE u.BatchId = fa.BatchId AND t.SubjectId = fa.SubjectId)
      AND NOT EXISTS (
        SELECT 1 FROM dbo.PracticeDrafts d JOIN dbo.Users u ON u.UserId = d.StudentId
          JOIN dbo.Activities a ON a.ActivityId = d.ActivityId JOIN dbo.Topics t ON t.TopicId = a.TopicId
         WHERE u.BatchId = fa.BatchId AND t.SubjectId = fa.SubjectId)`,
    { id },
  );
  if (!rows.length) {
    if (!(await queryOne('SELECT 1 AS x FROM dbo.FacultyAssignments WHERE AssignmentId = @id', { id }))) throw notFound('Assignment not found');
    throw conflict('This batch already has work in the subject. Change the faculty member instead, or archive the subject.');
  }
  res.status(204).end();
});
