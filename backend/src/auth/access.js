import { queryOne } from '../db.js';
import { forbidden } from '../http.js';
import { ROLE } from './roles.js';

/** 403 unless faculty is assigned to the subject in at least one batch (read access). Admin always passes. */
export async function assertAssignedToSubject(user, subjectId) {
  if (user.RoleName === ROLE.ADMIN) return;
  const row = await queryOne(
    `SELECT 1 AS ok FROM dbo.FacultyAssignments WHERE SubjectId = @subjectId AND FacultyId = @facultyId`,
    { subjectId, facultyId: user.UserId },
  );
  if (!row) throw forbidden('You are not assigned to this subject');
}
