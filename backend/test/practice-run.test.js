import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { api, demoUser, login, startServer, stopServer } from './helpers.js';
import { query, queryOne } from '../src/db.js';
import { recordPracticeRun } from '../src/practice/record.js';

const count = async () => (await queryOne(`SELECT COUNT(*) AS n FROM dbo.LearningActivity WHERE EventType = N'PracticeRun'`)).n;
let student;
let lessonId;
let activityId;

before(async () => {
  await startServer();
  student = await demoUser('student');
  const seen = `JOIN dbo.Topics t ON t.TopicId = x.TopicId JOIN dbo.FacultyAssignments fa ON fa.SubjectId = t.SubjectId
    WHERE fa.BatchId = @b AND x.Status = N'Published' AND t.Status = N'Published'`;
  lessonId = (await queryOne(`SELECT TOP 1 x.LessonId AS id FROM dbo.Lessons x ${seen}`, { b: student.BatchId })).id;
  activityId = (await queryOne(`SELECT TOP 1 x.ActivityId AS id FROM dbo.Activities x ${seen}`, { b: student.BatchId })).id;
});
after(stopServer);

test('a student run on a lesson or an activity is recorded once each', async () => {
  const start = await count();
  await recordPracticeRun(student, { lessonId });
  await recordPracticeRun(student, { activityId });
  assert.equal(await count(), start + 2);
  const rows = await query(`SELECT TOP 2 LessonId, ActivityId FROM dbo.LearningActivity WHERE EventType = N'PracticeRun' ORDER BY EventId DESC`);
  assert.deepEqual(rows.map((r) => [r.LessonId, r.ActivityId]), [[null, activityId], [lessonId, null]]);
});

test('faculty runs, missing context and unknown ids record nothing and never throw', async () => {
  const start = await count();
  await recordPracticeRun(await demoUser('faculty'), { lessonId });
  await recordPracticeRun(student, {});
  await recordPracticeRun(student, { lessonId: 999999 });
  await recordPracticeRun(student, { activityId: 999999 });
  assert.equal(await count(), start);
});

test('a run with an invalid context id is refused', async () => {
  const cookie = await login('student');
  const res = await api('POST', '/api/v1/execute/sql', { cookie, body: { sql: 'SELECT 1', lessonId: -1 } });
  assert.equal(res.status, 400);
});
