import { queryOne } from '../db.js';
import { notFound } from '../http.js';
import { ROLE } from './roles.js';

/**
 * 404 unless faculty is assigned to the subject in at least one batch (read access). Admin always passes.
 * Not-yours answers exactly like a missing row (`<what> not found`), so ids cannot be probed (#91).
 */
export async function assertAssignedToSubject(user, subjectId, what = 'Subject') {
  if (user.RoleName === ROLE.ADMIN) return;
  const row = await queryOne(
    `SELECT 1 AS ok FROM dbo.FacultyAssignments WHERE SubjectId = @subjectId AND FacultyId = @facultyId`,
    { subjectId, facultyId: user.UserId },
  );
  if (!row) throw notFound(`${what} not found`);
}
