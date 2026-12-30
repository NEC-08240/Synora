import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { api, login, startServer, stopServer, demoUser, createActivityFixture, cleanupFixtures, unique } from './helpers.js';
import { query, queryOne } from '../src/db.js';

let student, faculty, admin, stu, fac;
let fx; // fixture topic with two graded activities
let extraUser;

const addSubmission = (activityId, score, studentId = stu.UserId) =>
  query(
    `INSERT dbo.Submissions (StudentId, ActivityId, AttemptNo, Status, Score, GradedAt)
     VALUES (@s, @a, (SELECT ISNULL(MAX(AttemptNo),0)+1 FROM dbo.Submissions WHERE StudentId=@s AND ActivityId=@a), N'Graded', @sc, SYSUTCDATETIME())`,
    { s: studentId, a: activityId, sc: score },
  );

before(async () => {
  await startServer();
  [student, faculty, admin] = await Promise.all([login('student'), login('faculty'), login('admin')]);
  [stu, fac] = [await demoUser('student'), await demoUser('faculty')];
  fx = await createActivityFixture({ subject: 'C Programming' });
  const second = await queryOne(
    `INSERT dbo.Activities (TopicId, Title, Instructions, ActivityType, IsGraded, MaxScore, Status, CreatedBy)
     OUTPUT INSERTED.ActivityId VALUES (@t, @n, N'x', N'Quiz', 1, 20, N'Published', @by)`,
    { t: fx.topicId, n: `fx-${unique()}`, by: fac.UserId },
  );
  fx.activity2 = second.ActivityId;
  await query('DELETE FROM dbo.Recommendations WHERE StudentId = @s', { s: stu.UserId });
  await query('DELETE FROM dbo.StudentProgress WHERE StudentId = @s', { s: stu.UserId });
});

after(async () => {
  await query('DELETE FROM dbo.Recommendations WHERE TopicId = @t', { t: fx.topicId });
  await query('DELETE FROM dbo.StudentProgress WHERE TopicId = @t', { t: fx.topicId });
  if (extraUser) await query('DELETE FROM dbo.Users WHERE UserId = @u', { u: extraUser });
  await cleanupFixtures();
  await stopServer();
});

test('graded submissions yield one StudentProgress row: best per activity, averaged', async () => {
  await addSubmission(fx.activityId, 4); // 40%
  await addSubmission(fx.activityId, 8); // best 80%
  await addSubmission(fx.activity2, 5); // 25%
  const { refreshStudent } = await import('../src/analytics/service.js');
  await refreshStudent(stu.UserId);
  const rows = await query('SELECT AggregateScorePct FROM dbo.StudentProgress WHERE StudentId=@s AND TopicId=@t', { s: stu.UserId, t: fx.topicId });
  assert.equal(rows.length, 1);
  assert.equal(Number(rows[0].AggregateScorePct), 52.5);
});

test('GET /progress/me returns own rows; non-students get 403', async () => {
  const res = await api('GET', '/api/v1/progress/me', { cookie: student });
  assert.equal(res.status, 200);
  const row = res.body.find((r) => r.topicId === fx.topicId);
  assert.equal(row.aggregateScorePct, 52.5);
  assert.deepEqual(Object.keys(row).sort(), ['aggregateScorePct', 'lastUpdatedAt', 'subjectId', 'topicId', 'topicTitle']);
  assert.equal((await api('GET', '/api/v1/progress/me', { cookie: faculty })).status, 403);
});

test('recommendations: LOW_SCORE below threshold, deduped on repeat, only the caller sees own rows', async () => {
  await query('UPDATE dbo.Submissions SET Score = 1 WHERE StudentId=@s AND ActivityId=@a', { s: stu.UserId, a: fx.activityId });
  const first = await api('GET', '/api/v1/recommendations/me', { cookie: student });
  assert.equal(first.status, 200);
  const mine = first.body.filter((r) => r.topicId === fx.topicId && r.ruleCode === 'LOW_SCORE');
  assert.equal(mine.length, 1);
  assert.match(mine[0].reason, /below the 50%/);
  assert.ok(mine[0].topicTitle);
  const again = await api('GET', '/api/v1/recommendations/me', { cookie: student });
  assert.equal(again.body.filter((r) => r.topicId === fx.topicId && r.ruleCode === 'LOW_SCORE').length, 1, 'no duplicate within 7 days');
  assert.equal((await api('GET', '/api/v1/recommendations/me', { cookie: faculty })).status, 403);
  await query('UPDATE dbo.Submissions SET Score = 10 WHERE StudentId=@s AND ActivityId=@a', { s: stu.UserId, a: fx.activityId });
  const recovered = await api('GET', '/api/v1/recommendations/me', { cookie: student });
  assert.ok(!recovered.body.some((r) => r.topicId === fx.topicId && r.ruleCode === 'LOW_SCORE'), 'hidden once the score recovers');
  await query('UPDATE dbo.Submissions SET Score = 1 WHERE StudentId=@s AND ActivityId=@a', { s: stu.UserId, a: fx.activityId });
});

test('recommendations: a student with no data gets []', async () => {
  const email = `norec-${unique()}@synora.local`;
  const base = await queryOne('SELECT RoleId, BatchId FROM dbo.Users WHERE UserId=@u', { u: stu.UserId });
  const { UserId } = await queryOne(
    `INSERT dbo.Users (Name, Email, PasswordHash, RoleId, BatchId, Status) OUTPUT INSERTED.UserId VALUES (N'No Rec', @e, N'x', @r, @b, N'Active')`,
    { e: email, r: base.RoleId, b: base.BatchId },
  );
  extraUser = UserId; // removed in after()
  const { refreshStudent } = await import('../src/analytics/service.js');
  await refreshStudent(UserId);
  assert.equal((await query('SELECT 1 AS x FROM dbo.Recommendations WHERE StudentId=@u', { u: UserId })).length, 0);
});

test('FOCUS_LOSS fires above the limit via TabSwitch events', async () => {
  for (let i = 0; i < 11; i++) {
    await query("INSERT dbo.LearningActivity (StudentId, EventType, ActivityId) VALUES (@s, N'TabSwitch', @a)", { s: stu.UserId, a: fx.activity2 });
  }
  const res = await api('GET', '/api/v1/recommendations/me', { cookie: student });
  const rec = res.body.find((r) => r.ruleCode === 'FOCUS_LOSS' && r.activityId === fx.activity2);
  assert.ok(rec);
});

test('faculty analytics: averages and submission counts match seeded data; admin sees the same', async () => {
  await query('UPDATE dbo.Submissions SET Score = 8 WHERE StudentId=@s AND ActivityId=@a', { s: stu.UserId, a: fx.activityId });
  const { refreshStudent } = await import('../src/analytics/service.js');
  await refreshStudent(stu.UserId); // best 8/10=80%, 5/20=25% -> 52.5
  const path = `/api/v1/analytics/batches/${stu.BatchId}/topics`;
  const res = await api('GET', path, { cookie: faculty });
  assert.equal(res.status, 200);
  const row = res.body.find((r) => r.topicId === fx.topicId);
  assert.equal(row.avgScorePct, 52.5);
  assert.equal(row.submissionCount, 3);
  assert.deepEqual(Object.keys(row).sort(), ['avgScorePct', 'subjectId', 'subjectTitle', 'submissionCount', 'topicId', 'topicTitle']);
  const adm = await api('GET', path, { cookie: admin });
  assert.equal(adm.status, 200);
  assert.equal(adm.body.find((r) => r.topicId === fx.topicId).submissionCount, 3);
});

test('faculty analytics: per-student rows list the batch student', async () => {  const res = await api('GET', `/api/v1/analytics/batches/${stu.BatchId}/students`, { cookie: faculty });  assert.equal(res.status, 200);  const row = res.body.find((r) => r.studentId === stu.UserId);  assert.ok(row && row.submissionCount > 0 && typeof row.avgScorePct === 'number');  assert.equal((await api('GET', `/api/v1/analytics/batches/${stu.BatchId}/students`, { cookie: student })).status, 403);});
test('faculty analytics: students 403, unknown batch 404, unassigned faculty 404, only assigned subjects', async () => {
  assert.equal((await api('GET', `/api/v1/analytics/batches/${stu.BatchId}/topics`, { cookie: student })).status, 403);
  assert.equal((await api('GET', '/api/v1/analytics/batches/99999999/topics', { cookie: faculty })).status, 404);
  assert.equal((await api('GET', '/api/v1/analytics/batches/99999999/topics', { cookie: admin })).status, 404);
  // Faculty assigned to a different batch only: remove-by-scope check using a batch they are not assigned to.
  const { BatchId } = await queryOne(
    `INSERT dbo.Batches (Name, AcademicYear, Status, CreatedBy) OUTPUT INSERTED.BatchId VALUES (@n, N'2099', N'Active', @by)`,
    { n: `an-${unique()}`, by: fac.UserId },
  );
  try {
    assert.equal((await api('GET', `/api/v1/analytics/batches/${BatchId}/topics`, { cookie: faculty })).status, 404);
  } finally {
    await query('DELETE FROM dbo.Batches WHERE BatchId=@b', { b: BatchId });
  }
});

test('faculty alerts: flags the batch student with rule and detail; admin sees the same; student 403', async () => {
  const path = `/api/v1/analytics/batches/${stu.BatchId}/alerts`;
  const res = await api('GET', path, { cookie: faculty });
  assert.equal(res.status, 200);
  const row = res.body.find((r) => r.studentId === stu.UserId && r.rule === 'FOCUS_LOSS');
  assert.ok(row, 'tab-switch student is flagged');
  assert.deepEqual(Object.keys(row).sort(), ['detail', 'rule', 'studentId', 'studentName']);
  assert.ok(row.studentName);
  assert.ok(!res.body.some((r) => r.rule === 'LOW_SCORE' && r.studentId === stu.UserId), '52.5% is not weak');
  assert.deepEqual((await api('GET', path, { cookie: admin })).body, res.body);
  assert.equal((await api('GET', path, { cookie: student })).status, 403);
});

test('faculty alerts ignore scores from subjects the faculty does not teach that batch', async () => {
  const path = `/api/v1/analytics/batches/${stu.BatchId}/alerts`;
  const other = await createActivityFixture({ subject: 'DBMS/SQL' });
  await addSubmission(other.activityId, 0);
  const low = async (cookie) => (await api('GET', path, { cookie })).body
    .some((r) => r.studentId === stu.UserId && r.rule === 'LOW_SCORE');
  const link = `WHERE BatchId = @b AND SubjectId = @s`;
  const p = { b: stu.BatchId, s: other.subjectId };
  const { AssignedBy } = await queryOne(`SELECT AssignedBy FROM dbo.FacultyAssignments ${link}`, p);
  assert.equal(await low(faculty), true);
  await query(`DELETE FROM dbo.FacultyAssignments ${link}`, p);
  try {
    assert.equal(await low(faculty), false);
    assert.equal(await low(admin), true);
  } finally {
    await query(`INSERT dbo.FacultyAssignments (BatchId, SubjectId, FacultyId, AssignedBy) VALUES (@b, @s, @f, @by)`,
      { ...p, f: fac.UserId, by: AssignedBy });
  }
});

test('platform report: admin gets counts and health, faculty 403', async () => {
  const res = await api('GET', '/api/v1/analytics/platform', { cookie: admin });
  assert.equal(res.status, 200);
  assert.ok(res.body.users.find((u) => u.role === 'Student').total >= 1);
  assert.ok(res.body.batches.find((b) => b.batchId === stu.BatchId).submissions >= 1);
  assert.ok(res.body.last7Days.submissions >= 0);
  assert.deepEqual(res.body.health, { database: true, codeRunner: false, tutorConfigured: false });
  assert.equal((await api('GET', '/api/v1/analytics/platform', { cookie: faculty })).status, 403);
});

test('topics count only the activities a student has not submitted; old tab-switch advice is hidden', async () => {
  const { subjectId } = await queryOne('SELECT SubjectId AS subjectId FROM dbo.Topics WHERE TopicId=@t', { t: fx.topicId });
  const open = async () => (await api('GET', `/api/v1/subjects/${subjectId}/topics`, { cookie: student }))
    .body.topics.find((t) => t.topicId === fx.topicId).openActivities;
  await query('DELETE FROM dbo.Submissions WHERE StudentId=@s AND ActivityId=@a', { s: stu.UserId, a: fx.activity2 });
  assert.equal(await open(), 1);
  await addSubmission(fx.activity2, 0);
  assert.equal(await open(), 0);
  await query(`UPDATE dbo.Recommendations SET CreatedAt = DATEADD(DAY, -30, SYSUTCDATETIME()) WHERE StudentId=@s AND RuleCode=N'FOCUS_LOSS'`, { s: stu.UserId });
  await query(`UPDATE dbo.LearningActivity SET OccurredAt = DATEADD(DAY, -30, SYSUTCDATETIME()) WHERE StudentId=@s AND EventType=N'TabSwitch'`, { s: stu.UserId });
  const res = await api('GET', '/api/v1/recommendations/me', { cookie: student });
  assert.ok(!res.body.some((r) => r.ruleCode === 'FOCUS_LOSS' && r.activityId === fx.activity2));
});
