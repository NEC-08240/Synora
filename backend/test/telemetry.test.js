import { test, before, after, mock } from 'node:test';
import assert from 'node:assert/strict';
import { api, login, startServer, stopServer } from './helpers.js';
import { query, queryOne } from '../src/db.js';
import { recordAiQuery } from '../src/ai/sessions.js';

let student;
let faculty;
let studentId;
let lessonIds;

before(async () => {
  await startServer();
  student = await login('student');
  faculty = await login('faculty');
  studentId = (await api('GET', '/api/v1/auth/me', { cookie: student })).body.user.userId;
  const topics = (await api('GET', '/api/v1/subjects/1/topics', { cookie: student })).body.topics;
  const lessons = (await api('GET', `/api/v1/topics/${topics[0].topicId}/lessons`, { cookie: student })).body.lessons;
  lessonIds = lessons.map((l) => l.lessonId);
  // Clear this student's LessonViewed rows so the 60 s dedupe window from an earlier run cannot leak in.
  await query(`DELETE FROM dbo.LearningActivity WHERE StudentId = @id AND EventType = N'LessonViewed'`, { id: studentId });
});
after(stopServer);

const countEvents = async (eventType, lessonId) =>
  (await queryOne(
    `SELECT COUNT(*) AS n FROM dbo.LearningActivity WHERE StudentId = @id AND EventType = @type AND LessonId = @lid`,
    { id: studentId, type: eventType, lid: lessonId },
  )).n;

const latestEvent = (eventType) =>
  queryOne(`SELECT TOP 1 StudentId, LessonId, ActivityId FROM dbo.LearningActivity WHERE EventType = @type ORDER BY EventId DESC`, {
    type: eventType,
  });

test('POST /lessons/:id/events records LessonViewed for the student, then dedupes within 60 s', async () => {
  const lessonId = lessonIds[1];
  const before = await countEvents('LessonViewed', lessonId);
  const first = await api('POST', `/api/v1/lessons/${lessonId}/events`, { cookie: student, body: { eventType: 'LessonViewed' } });
  assert.equal(first.status, 201);
  const row = await latestEvent('LessonViewed');
  assert.equal(row.StudentId, studentId);
  assert.equal(row.LessonId, lessonId);

  const second = await api('POST', `/api/v1/lessons/${lessonId}/events`, { cookie: student, body: { eventType: 'LessonViewed' } });
  assert.equal(second.status, 204);
  assert.equal(await countEvents('LessonViewed', lessonId), before + 1, 'duplicate within 60 s is not stored');
});

test('POST /lessons/:id/events: non-students get 403 and write nothing', async () => {
  const lessonId = lessonIds[2];
  const before = await countEvents('LessonViewed', lessonId);
  const res = await api('POST', `/api/v1/lessons/${lessonId}/events`, { cookie: faculty, body: { eventType: 'LessonViewed' } });
  assert.equal(res.status, 403);
  assert.equal(await countEvents('LessonViewed', lessonId), before);
});

test('POST /lessons/:id/events validates the body and the lesson', async () => {
  const lessonId = lessonIds[2];
  const before = await countEvents('LessonViewed', lessonId);
  assert.equal((await api('POST', `/api/v1/lessons/${lessonId}/events`, { cookie: student, body: { eventType: 'AIQuery' } })).status, 400);
  assert.equal((await api('POST', `/api/v1/lessons/${lessonId}/events`, { cookie: student, body: {} })).status, 400);
  assert.equal((await api('POST', '/api/v1/lessons/999999/events', { cookie: student, body: { eventType: 'LessonViewed' } })).status, 404);
  assert.equal(await countEvents('LessonViewed', lessonId), before);
});

test('GET /lessons/:id records LessonViewed with the viewing student and the lesson', async () => {
  const lessonId = lessonIds[0];
  await api('GET', `/api/v1/lessons/${lessonId}`, { cookie: student });
  const row = await latestEvent('LessonViewed');
  assert.equal(row.StudentId, studentId);
  assert.equal(row.LessonId, lessonId);
  assert.equal(row.ActivityId, null);
});

test('telemetry CHECK constraints reject events missing required context or with unknown type', async () => {
  const insert = (eventType, lesson, activity) =>
    query(
      `INSERT INTO dbo.LearningActivity (StudentId, EventType, LessonId, ActivityId) VALUES (@s, @t, @l, @a)`,
      { s: studentId, t: eventType, l: lesson, a: activity },
    );
  await assert.rejects(insert('LessonViewed', null, null), /CK_LearningActivity_RequiredContext/);
  await assert.rejects(insert('TabSwitch', null, null), /CK_LearningActivity_RequiredContext/);
  await assert.rejects(insert('NotAnEvent', lessonIds[0], null), /CK_LearningActivity_EventType/);
});

test('AIQuery is written for a student tutor session; a faculty attempt writes nothing', async () => {
  const lessonId = lessonIds[0];
  const before = await countEvents('AIQuery', lessonId);
  const denied = await api('POST', '/api/v1/ai/sessions', { cookie: faculty, body: { lessonId } });
  assert.equal(denied.status, 403);
  const res = await api('POST', '/api/v1/ai/sessions', { cookie: student, body: { lessonId } });
  assert.equal(res.status, 201);
  assert.equal(await countEvents('AIQuery', lessonId), before + 1);
  const row = await latestEvent('AIQuery');
  assert.equal(row.StudentId, studentId);
  assert.equal(row.LessonId, lessonId);
});

test('recordAiQuery logs a failing insert and never throws', async () => {
  const logged = mock.method(console, 'error', () => {});
  try {
    const failingWrite = async () => {
      throw new Error('insert failed');
    };
    await assert.doesNotReject(recordAiQuery(studentId, lessonIds[0], failingWrite));
    assert.equal(logged.mock.callCount(), 1);
    assert.match(String(logged.mock.calls[0].arguments[0]), /AIQuery/);
  } finally {
    logged.mock.restore();
  }
});
