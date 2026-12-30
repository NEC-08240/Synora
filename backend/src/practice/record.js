import { query, queryOne } from '../db.js';
import { ROLE } from '../auth/roles.js';
import { assertCanReadActivity, loadActivity } from '../assessment/access.js';
import { assertCanReadLesson } from '../routes/content.js';

/**
 * FR5.1: one PracticeRun event per student run, never the code or its output.
 * Never throws and is not awaited by the route: recording must not break or delay a run.
 */
export async function recordPracticeRun(user, { activityId = null, lessonId = null }) {
  if (user.RoleName !== ROLE.STUDENT || (activityId === null) === (lessonId === null)) return;
  try {
    // A forged id the student cannot read is not recorded, so it cannot skew faculty analytics.
    if (activityId !== null) {
      const activity = await loadActivity(activityId);
      await assertCanReadActivity(user, activity);
      // Archived subjects stay readable to students for past grades; new runs there are not counted.
      if (!(await queryOne(`SELECT 1 AS ok FROM dbo.Subjects WHERE SubjectId = @s AND Status = N'Active'`, { s: activity.SubjectId }))) return;
    } else await assertCanReadLesson(user, lessonId);
    await query(
      `INSERT INTO dbo.LearningActivity (StudentId, EventType, LessonId, ActivityId) VALUES (@sid, N'PracticeRun', @lid, @aid)`,
      { sid: user.UserId, lid: lessonId, aid: activityId },
    );
  } catch (err) {
    console.error(`practice run not recorded: ${err.message}`);
  }
}
