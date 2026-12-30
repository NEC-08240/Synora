import { queryOne } from '../db.js';
import { forbidden, notFound } from '../http.js';
import { assertAssignedToSubject } from '../auth/access.js';
import { ROLE } from '../auth/roles.js';
import { assertCanReadSubject } from '../routes/content.js';

/*
 * Access rules for assessment (spec section 3). This is the ONE place the authoring rule (decision D1) lives:
 * to change it, edit assertCanAuthorActivity only.
 *
 * Unlike the content helpers, Administrator is NOT let through by default: Admin is read-only here, so
 * authoring and grading reject Admin explicitly.
 */

/** Activity row plus the owning SubjectId and Topic status; 404 when it does not exist. */
export async function loadActivity(activityId) {
  const row = await queryOne(
    `SELECT a.*, t.SubjectId, t.Status AS TopicStatus
       FROM dbo.Activities a JOIN dbo.Topics t ON t.TopicId = a.TopicId
      WHERE a.ActivityId = @id`,
    { id: activityId },
  );
  if (!row) throw notFound('Activity not found');
  return row;
}

export function assertStudent(user) {
  if (user.RoleName !== ROLE.STUDENT) throw forbidden('Students only');
}

/**
 * Students: Activity Published AND its Topic Published AND the subject is allocated to their batch.
 * Faculty: assigned to the subject in at least one batch (sees drafts). Admin: any.
 * Every "not yours" answer is the same 404 a missing row gives (`what`), so ids cannot be probed (#91).
 */
export async function assertCanReadActivity(user, activity, what = 'Activity') {
  if (user.RoleName !== ROLE.STUDENT) return assertAssignedToSubject(user, activity.SubjectId, what);
  if (activity.Status !== 'Published' || activity.TopicStatus !== 'Published') throw notFound(`${what} not found`);
  await assertCanReadSubject(user, activity.SubjectId, what); // same batch-allocation rule content.js applies (req.user.BatchId is loaded by requireAuth)
}

// Routes also call these before loading the row, so a wrong role cannot tell an existing id (403) from a missing one (404).
export function assertFacultyAuthor(user) {
  if (user.RoleName !== ROLE.FACULTY) throw forbidden('Only faculty can author activities');
}
export function assertFacultyGrader(user) {
  if (user.RoleName !== ROLE.FACULTY) throw forbidden('Only faculty can grade submissions');
}

/** D1 (decided): Faculty assigned to the subject in at least one batch. Administrator is read-only. */
export async function assertCanAuthorActivity(user, subjectId, what = 'Activity') {
  assertFacultyAuthor(user);
  await assertAssignedToSubject(user, subjectId, what);
}

/** Grading scope is batch-level: faculty assigned to the STUDENT's batch for the activity's subject. */
export async function assertCanGradeSubmission(user, submission) {
  assertFacultyGrader(user);
  const row = await queryOne(
    `SELECT 1 AS ok
       FROM dbo.Users s
       JOIN dbo.Activities a ON a.ActivityId = @activityId
       JOIN dbo.Topics t ON t.TopicId = a.TopicId
       JOIN dbo.FacultyAssignments fa
         ON fa.BatchId = s.BatchId AND fa.SubjectId = t.SubjectId AND fa.FacultyId = @facultyId
      WHERE s.UserId = @studentId`,
    { activityId: submission.ActivityId, studentId: submission.StudentId, facultyId: user.UserId },
  );
  if (!row) throw notFound('Submission not found');
}

/** Own submissions for students, batch faculty for faculty, any for Administrator (read-only). */
export async function assertCanReadSubmission(user, submission) {
  if (user.RoleName === ROLE.ADMIN) return;
  if (user.RoleName === ROLE.STUDENT) {
    if (submission.StudentId !== user.UserId) throw notFound('Submission not found');
    return;
  }
  await assertCanGradeSubmission(user, submission);
}

/** Reading only: a student keeps sight of an archived activity they submitted to, with its score and feedback (FR3.3, FR4.7). */
export async function assertCanReviewActivity(user, activity) {
  if (user.RoleName !== ROLE.STUDENT) return assertCanReadActivity(user, activity);
  const mine = await queryOne('SELECT TOP 1 SubmissionId FROM dbo.Submissions WHERE ActivityId = @a AND StudentId = @s',
    { a: activity.ActivityId, s: user.UserId });
  if (mine) return assertCanReadActivity(user, activity.Status === 'Archived' ? { ...activity, Status: 'Published' } : activity);
  await assertCanReadActivity(user, activity);
  // An archived subject offers nothing new to open.
  const active = await queryOne("SELECT 1 AS ok FROM dbo.Subjects WHERE SubjectId = @id AND Status = N'Active'", { id: activity.SubjectId });
  if (!active) throw notFound('Activity not found');
}
