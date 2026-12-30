import { query } from '../db.js';
import { config } from '../config.js';
import { aggregateScorePct, evaluateRules } from './rules.js';

/**
 * Recomputes StudentProgress for the student and inserts any new Recommendations (ADR 0006).
 * Idempotent: progress is an upsert on (StudentId, TopicId), recommendations are deduped by the rules.
 */
export async function refreshStudent(studentId, now = new Date()) {
  const p = { s: studentId };
  const [graded, lastAny, lastTopic, switches, recent] = await Promise.all([
    query(
      `SELECT t.TopicId, t.Title, s.ActivityId, s.Score, a.MaxScore
         FROM dbo.Submissions s
         JOIN dbo.Activities a ON a.ActivityId = s.ActivityId
         JOIN dbo.Topics t ON t.TopicId = a.TopicId
        WHERE s.StudentId = @s AND s.Status = N'Graded' AND a.IsGraded = 1`, p),
    query('SELECT MAX(OccurredAt) AS at FROM dbo.LearningActivity WHERE StudentId = @s', p),
    query(
      `SELECT TOP 1 COALESCE(l.TopicId, a.TopicId) AS TopicId
         FROM dbo.LearningActivity la
         LEFT JOIN dbo.Lessons l ON l.LessonId = la.LessonId
         LEFT JOIN dbo.Activities a ON a.ActivityId = la.ActivityId
        WHERE la.StudentId = @s AND COALESCE(l.TopicId, a.TopicId) IS NOT NULL
        ORDER BY la.OccurredAt DESC, la.EventId DESC`, p),
    query(
      `SELECT la.ActivityId, a.TopicId, t.Title, COUNT(*) AS Cnt
         FROM dbo.LearningActivity la
         JOIN dbo.Activities a ON a.ActivityId = la.ActivityId
         JOIN dbo.Topics t ON t.TopicId = a.TopicId
        WHERE la.StudentId = @s AND la.EventType = N'TabSwitch' AND la.OccurredAt >= DATEADD(DAY, -@d, SYSUTCDATETIME())
        GROUP BY la.ActivityId, a.TopicId, t.Title`, { ...p, d: config.analytics.dedupeDays }),
    query(
      `SELECT RuleCode, TopicId, CreatedAt FROM dbo.Recommendations
        WHERE StudentId = @s AND CreatedAt >= DATEADD(DAY, -@d, SYSUTCDATETIME())`,
      { ...p, d: config.analytics.dedupeDays }),
  ]);

  const byTopic = new Map();
  for (const g of graded) {
    const t = byTopic.get(g.TopicId) ?? { topicId: g.TopicId, title: g.Title, attempts: [] };
    t.attempts.push({ activityId: g.ActivityId, score: g.Score, maxScore: g.MaxScore });
    byTopic.set(g.TopicId, t);
  }
  const topics = [...byTopic.values()].map((t) => ({ topicId: t.topicId, title: t.title, pct: aggregateScorePct(t.attempts) }));

  for (const t of topics) {
    if (t.pct == null) continue;
    await query(
      `MERGE dbo.StudentProgress WITH (HOLDLOCK) AS sp
       USING (SELECT @s AS StudentId, @t AS TopicId) AS src ON sp.StudentId = src.StudentId AND sp.TopicId = src.TopicId
       WHEN MATCHED THEN UPDATE SET AggregateScorePct = @pct, LastUpdatedAt = SYSUTCDATETIME()
       WHEN NOT MATCHED THEN INSERT (StudentId, TopicId, AggregateScorePct) VALUES (@s, @t, @pct);`,
      { s: studentId, t: t.topicId, pct: t.pct },
    );
  }

  const recs = evaluateRules(
    {
      topics,
      lastEvent: lastAny[0]?.at ? { at: lastAny[0].at, topicId: lastTopic[0]?.TopicId ?? null } : null,
      tabSwitches: switches.map((r) => ({ activityId: r.ActivityId, topicId: r.TopicId, title: r.Title, count: r.Cnt })),
      recent: recent.map((r) => ({ ruleCode: r.RuleCode, topicId: r.TopicId, createdAt: r.CreatedAt })),
      now,
    },
    config.analytics,
  );
  for (const r of recs) {
    await query(
      'INSERT dbo.Recommendations (StudentId, TopicId, ActivityId, RuleCode, Reason) VALUES (@s, @t, @a, @c, @r)',
      { s: studentId, t: r.topicId, a: r.activityId, c: r.ruleCode, r: r.reason.slice(0, 255) },
    );
  }
}

/** Best-effort trigger for the grading paths: analytics must never fail a grade that was already saved. */
export async function refreshAfterGrade(studentId) {
  try {
    await refreshStudent(studentId);
  } catch (err) {
    console.error('Analytics refresh failed:', err?.message);
  }
}

/**
 * Read-only student flags for a batch (R1-R3 from rules.js, no dedupe, nothing written).
 * Returns [{ studentId, studentName, rule, detail }], one row per fired rule.
 * A facultyId limits scores and tab switches to the subjects that faculty teaches this batch (inactivity is overall).
 */
export async function batchAlerts(batchId, facultyId = null, now = new Date()) {
  const p = { b: batchId, f: facultyId };
  const mySubjects = `(@f IS NULL OR t.SubjectId IN (SELECT fa.SubjectId FROM dbo.FacultyAssignments fa WHERE fa.BatchId = @b AND fa.FacultyId = @f))`;
  const [students, graded, lastAny, lastTopic, switches] = await Promise.all([
    query(`SELECT u.UserId, u.Name FROM dbo.Users u JOIN dbo.Roles r ON r.RoleId = u.RoleId
            WHERE u.BatchId = @b AND r.RoleName = N'Student' AND u.Status = N'Active' ORDER BY u.Name, u.UserId`, p),
    query(
      `SELECT s.StudentId, t.TopicId, t.Title, s.ActivityId, s.Score, a.MaxScore
         FROM dbo.Submissions s JOIN dbo.Users u ON u.UserId = s.StudentId
         JOIN dbo.Activities a ON a.ActivityId = s.ActivityId JOIN dbo.Topics t ON t.TopicId = a.TopicId
        WHERE u.BatchId = @b AND s.Status = N'Graded' AND a.IsGraded = 1 AND ${mySubjects}`, p),
    query(
      `SELECT la.StudentId, MAX(la.OccurredAt) AS at FROM dbo.LearningActivity la JOIN dbo.Users u ON u.UserId = la.StudentId
        WHERE u.BatchId = @b GROUP BY la.StudentId`, p),
    query(
      `SELECT x.StudentId, x.TopicId FROM (
         SELECT la.StudentId, COALESCE(l.TopicId, a.TopicId) AS TopicId,
                ROW_NUMBER() OVER (PARTITION BY la.StudentId ORDER BY la.OccurredAt DESC, la.EventId DESC) AS rn
           FROM dbo.LearningActivity la JOIN dbo.Users u ON u.UserId = la.StudentId
           LEFT JOIN dbo.Lessons l ON l.LessonId = la.LessonId
           LEFT JOIN dbo.Activities a ON a.ActivityId = la.ActivityId
          WHERE u.BatchId = @b AND COALESCE(l.TopicId, a.TopicId) IS NOT NULL) x
        WHERE x.rn = 1`, p),
    query(
      `SELECT la.StudentId, la.ActivityId, a.TopicId, t.Title, COUNT(*) AS Cnt
         FROM dbo.LearningActivity la JOIN dbo.Users u ON u.UserId = la.StudentId
         JOIN dbo.Activities a ON a.ActivityId = la.ActivityId JOIN dbo.Topics t ON t.TopicId = a.TopicId
        WHERE u.BatchId = @b AND la.EventType = N'TabSwitch' AND la.OccurredAt >= DATEADD(DAY, -@d, SYSUTCDATETIME()) AND ${mySubjects}
        GROUP BY la.StudentId, la.ActivityId, a.TopicId, t.Title`, { ...p, d: config.analytics.dedupeDays }),
  ]);
  const mine = (rows, id) => rows.filter((r) => r.StudentId === id);
  const out = [];
  for (const st of students) {
    const byTopic = new Map();
    for (const g of mine(graded, st.UserId)) {
      const t = byTopic.get(g.TopicId) ?? { topicId: g.TopicId, title: g.Title, attempts: [] };
      t.attempts.push({ activityId: g.ActivityId, score: g.Score, maxScore: g.MaxScore });
      byTopic.set(g.TopicId, t);
    }
    const at = mine(lastAny, st.UserId)[0]?.at;
    const fired = evaluateRules({
      topics: [...byTopic.values()].map((t) => ({ topicId: t.topicId, title: t.title, pct: aggregateScorePct(t.attempts) })),
      lastEvent: at ? { at, topicId: mine(lastTopic, st.UserId)[0]?.TopicId ?? null } : null,
      tabSwitches: mine(switches, st.UserId).map((r) => ({ activityId: r.ActivityId, topicId: r.TopicId, title: r.Title, count: r.Cnt })),
      now,
    }, config.analytics);
    for (const r of fired) out.push({ studentId: st.UserId, studentName: st.Name, rule: r.ruleCode, detail: r.reason });
  }
  return out;
}
