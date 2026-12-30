import { config } from '../config.js';
import { Router } from 'express';
import { query, queryOne } from '../db.js';
import { notFound } from '../http.js';
import { idParam } from '../validate.js';
import { requireRole } from '../auth/middleware.js';
import { ROLE } from '../auth/roles.js';
import { isCodeRunnerReachable } from '../practice/code.js';
import { batchAlerts, refreshStudent } from './service.js';

export const analyticsRouter = Router();

analyticsRouter.get('/progress/me', requireRole(ROLE.STUDENT), async (req, res) => {
  const rows = await query(
    `SELECT sp.TopicId, t.Title, t.SubjectId, sp.AggregateScorePct, sp.LastUpdatedAt
       FROM dbo.StudentProgress sp JOIN dbo.Topics t ON t.TopicId = sp.TopicId
      WHERE sp.StudentId = @s ORDER BY t.SubjectId, t.OrderIndex`,
    { s: req.user.UserId },
  );
  res.json(rows.map((r) => ({
    topicId: r.TopicId, topicTitle: r.Title, subjectId: r.SubjectId, aggregateScorePct: r.AggregateScorePct, lastUpdatedAt: r.LastUpdatedAt,
  })));
});

// Refreshes first so time-based rules (INACTIVE) can fire without a submission; the rules dedupe, so repeat reads add nothing.
analyticsRouter.get('/recommendations/me', requireRole(ROLE.STUDENT), async (req, res) => {
  await refreshStudent(req.user.UserId);
  // One row per rule and topic (the newest); rules re-insert after the dedupe window while a condition still holds.
  const rows = await query(
    `SELECT TOP 20 r.RecommendationId, r.TopicId, t.Title, r.ActivityId, r.RuleCode, r.Reason, r.CreatedAt
       FROM (SELECT *, ROW_NUMBER() OVER (PARTITION BY RuleCode, TopicId ORDER BY CreatedAt DESC, RecommendationId DESC) AS rn
               FROM dbo.Recommendations WHERE StudentId = @s) r JOIN dbo.Topics t ON t.TopicId = r.TopicId
       JOIN dbo.Subjects s ON s.SubjectId = t.SubjectId AND s.Status = N'Active'
      WHERE r.rn = 1
        AND NOT (r.RuleCode = N'INACTIVE' AND EXISTS (SELECT 1 FROM dbo.LearningActivity la
                  WHERE la.StudentId = r.StudentId AND la.OccurredAt > r.CreatedAt))
        AND NOT (r.RuleCode = N'FOCUS_LOSS' AND r.CreatedAt < DATEADD(DAY, -@d, SYSUTCDATETIME()))
        -- A low-score advice stops showing once the topic score has recovered; the row is kept as history.
        AND NOT (r.RuleCode = N'LOW_SCORE' AND EXISTS (SELECT 1 FROM dbo.StudentProgress sp
                  WHERE sp.StudentId = r.StudentId AND sp.TopicId = r.TopicId AND sp.AggregateScorePct >= @low))
      ORDER BY r.CreatedAt DESC, r.RecommendationId DESC`,
    { s: req.user.UserId, low: config.analytics.lowScorePct, d: config.analytics.dedupeDays },
  );
  res.json(rows.map((r) => ({
    recommendationId: r.RecommendationId, topicId: r.TopicId, topicTitle: r.Title, activityId: r.ActivityId,
    ruleCode: r.RuleCode, reason: r.Reason, createdAt: r.CreatedAt,
  })));
});

// Faculty: only subjects they are assigned to in this batch; unassigned (or unknown batch) is 404. Admin: every subject allocated to the batch.
analyticsRouter.get('/analytics/batches/:id/topics', requireRole(ROLE.FACULTY, ROLE.ADMIN), async (req, res) => {
  const batchId = idParam(req.params.id);
  const facultyId = req.user.RoleName === ROLE.FACULTY ? req.user.UserId : null;
  const scope = `FROM dbo.FacultyAssignments fa WHERE fa.BatchId = @b AND (@f IS NULL OR fa.FacultyId = @f)`;
  const p = { b: batchId, f: facultyId, role: ROLE.STUDENT };
  if (!(await queryOne(`SELECT 1 AS ok ${scope}`, p))) throw notFound('Batch not found');
  const rows = await query(
    `SELECT t.TopicId, t.Title, t.SubjectId, sub.Title AS SubjectTitle,
            (SELECT AVG(sp.AggregateScorePct) FROM dbo.StudentProgress sp JOIN dbo.Users u ON u.UserId = sp.StudentId JOIN dbo.Roles r ON r.RoleId = u.RoleId
              WHERE sp.TopicId = t.TopicId AND u.BatchId = @b AND r.RoleName = @role AND u.Status = N'Active') AS AvgScorePct,
            (SELECT COUNT(*) FROM dbo.Submissions s JOIN dbo.Users u ON u.UserId = s.StudentId JOIN dbo.Activities a ON a.ActivityId = s.ActivityId JOIN dbo.Roles r ON r.RoleId = u.RoleId
              WHERE a.TopicId = t.TopicId AND u.BatchId = @b AND r.RoleName = @role AND u.Status = N'Active') AS SubmissionCount
       FROM dbo.Topics t JOIN dbo.Subjects sub ON sub.SubjectId = t.SubjectId
      WHERE t.Status = N'Published' AND t.SubjectId IN (SELECT fa.SubjectId ${scope})
      ORDER BY t.SubjectId, t.OrderIndex`,
    p,
  );
  res.json(rows.map((r) => ({
    topicId: r.TopicId, topicTitle: r.Title, subjectId: r.SubjectId, subjectTitle: r.SubjectTitle,
    avgScorePct: r.AvgScorePct == null ? null : Math.round(r.AvgScorePct * 100) / 100, submissionCount: r.SubmissionCount,
  })));
});

// Per-student view of the same data (FR4.4, FR5.5), limited to the same subjects as /topics.
analyticsRouter.get('/analytics/batches/:id/students', requireRole(ROLE.FACULTY, ROLE.ADMIN), async (req, res) => {
  const batchId = idParam(req.params.id);
  const facultyId = req.user.RoleName === ROLE.FACULTY ? req.user.UserId : null;
  const scope = `FROM dbo.FacultyAssignments fa WHERE fa.BatchId = @b AND (@f IS NULL OR fa.FacultyId = @f)`;
  const p = { b: batchId, f: facultyId, role: ROLE.STUDENT };
  if (!(await queryOne(`SELECT 1 AS ok ${scope}`, p))) throw notFound('Batch not found');
  const rows = await query(
    `SELECT u.UserId, u.Name,
            (SELECT AVG(sp.AggregateScorePct) FROM dbo.StudentProgress sp JOIN dbo.Topics t ON t.TopicId = sp.TopicId
              WHERE sp.StudentId = u.UserId AND t.Status = N'Published' AND t.SubjectId IN (SELECT fa.SubjectId ${scope})) AS AvgScorePct,
            (SELECT COUNT(*) FROM dbo.Submissions s JOIN dbo.Activities a ON a.ActivityId = s.ActivityId JOIN dbo.Topics t ON t.TopicId = a.TopicId
              WHERE s.StudentId = u.UserId AND t.SubjectId IN (SELECT fa.SubjectId ${scope})) AS SubmissionCount,
            (SELECT COUNT(*) FROM dbo.LearningActivity la
               LEFT JOIN dbo.Lessons l ON l.LessonId = la.LessonId LEFT JOIN dbo.Activities a ON a.ActivityId = la.ActivityId
               JOIN dbo.Topics t ON t.TopicId = COALESCE(l.TopicId, a.TopicId)
              WHERE la.StudentId = u.UserId AND la.EventType = N'PracticeRun' AND t.SubjectId IN (SELECT fa.SubjectId ${scope})) AS PracticeRuns
       FROM dbo.Users u JOIN dbo.Roles r ON r.RoleId = u.RoleId
      WHERE u.BatchId = @b AND r.RoleName = @role AND u.Status = N'Active'
      ORDER BY u.Name`,
    p,
  );
  res.json(rows.map((r) => ({
    studentId: r.UserId, name: r.Name, submissionCount: r.SubmissionCount, practiceRuns: r.PracticeRuns,
    avgScorePct: r.AvgScorePct == null ? null : Math.round(r.AvgScorePct * 100) / 100,
  })));
});

// Same access as /topics: faculty only for batches they are assigned to (else 404), admin any allocated batch. Read-only.
analyticsRouter.get('/analytics/batches/:id/alerts', requireRole(ROLE.FACULTY, ROLE.ADMIN), async (req, res) => {
  const batchId = idParam(req.params.id);
  const facultyId = req.user.RoleName === ROLE.FACULTY ? req.user.UserId : null;
  const assigned = await queryOne(
    `SELECT 1 AS ok FROM dbo.FacultyAssignments fa WHERE fa.BatchId = @b AND (@f IS NULL OR fa.FacultyId = @f)`,
    { b: batchId, f: facultyId },
  );
  if (!assigned) throw notFound('Batch not found');
  res.json(await batchAlerts(batchId, facultyId));
});

// Platform usage and health (synopsis: Admin analytics). Counts and names of batches only; no student content or settings values.
analyticsRouter.get('/analytics/platform', requireRole(ROLE.ADMIN), async (req, res) => {
  const [users, batches, activity, runnerUp] = await Promise.all([
    query(
      `SELECT r.RoleName AS role, SUM(CASE WHEN u.Status = N'Active' THEN 1 ELSE 0 END) AS active, COUNT(u.UserId) AS total
         FROM dbo.Roles r LEFT JOIN dbo.Users u ON u.RoleId = r.RoleId GROUP BY r.RoleName ORDER BY r.RoleName`,
    ),
    query(
      `SELECT b.BatchId AS batchId, b.Name AS name, b.AcademicYear AS academicYear, b.Status AS status,
              (SELECT COUNT(*) FROM dbo.Users u WHERE u.BatchId = b.BatchId AND u.Status = N'Active') AS students,
              (SELECT COUNT(*) FROM dbo.Submissions s JOIN dbo.Users u ON u.UserId = s.StudentId WHERE u.BatchId = b.BatchId) AS submissions
         FROM dbo.Batches b ORDER BY b.Name`,
    ),
    query(
      `SELECT EventType AS type, COUNT(*) AS count FROM dbo.LearningActivity
        WHERE OccurredAt >= DATEADD(day, -7, SYSUTCDATETIME()) GROUP BY EventType`,
    ),
    isCodeRunnerReachable(),
  ]);
  const week = Object.fromEntries(activity.map((r) => [r.type, r.count]));
  res.json({
    users,
    batches,
    last7Days: {
      lessonViews: week.LessonViewed ?? 0, submissions: week.ActivitySubmitted ?? 0,
      tutorQuestions: week.AIQuery ?? 0, tabSwitches: week.TabSwitch ?? 0, practiceRuns: week.PracticeRun ?? 0,
    },
    // The database answered the queries above, so it is up. The tutor is only checked for a configured key (a real call costs quota).
    health: { database: true, codeRunner: runnerUp, tutorConfigured: Boolean(config.ai.apiKey) },
  });
});
