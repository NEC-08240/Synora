import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { api, login, startServer, stopServer, unique, demoUser, createActivityFixture, cleanupFixtures } from './helpers.js';
import { queryOne } from '../src/db.js';

// Role guard matrix (issue #60, docs/technical/rbac-matrix.md): each route x actor -> expected status.
// Write routes are sent an empty body, so an allowed actor passes the guard and stops at validation (400)
// and nothing is mutated. Student = demo student (allocated batch), Faculty = demo faculty (assigned),
// Other = a fresh faculty with no assignment.
const ACTORS = ['student', 'faculty', 'other', 'admin', 'anon'];
const MISSING = 2_000_000_000;
let cookies;
let ids;

before(async () => {
  await startServer();
  const admin = await login('admin');
  const tag = unique();
  const password = `Pw-${tag}-matrix`;
  const email = `matrix-${tag}@synora.local`;
  const created = await api('POST', '/api/v1/users', { cookie: admin, body: { name: 'Matrix Other', email, password, role: 'Faculty' } });
  assert.equal(created.status, 201);
  const other = await api('POST', '/api/v1/auth/login', { body: { email, password } });
  cookies = { student: await login('student'), faculty: await login('faculty'), other: other.cookie, admin, anon: undefined };

  const fx = await createActivityFixture();
  const student = await demoUser('student');
  const sub = await queryOne(
    `INSERT dbo.Submissions (StudentId, ActivityId, AttemptNo, SubmittedContent, Status)
     OUTPUT INSERTED.SubmissionId VALUES (@s, @a, 1, N'x', N'Submitted')`,
    { s: student.UserId, a: fx.activityId },
  );
  const lesson = await queryOne(
    `SELECT TOP 1 l.LessonId FROM dbo.Lessons l JOIN dbo.Topics t ON t.TopicId = l.TopicId
      WHERE t.SubjectId = @s AND l.Status = N'Published' AND t.Status = N'Published'`,
    { s: fx.subjectId },
  );
  const fa = await queryOne('SELECT TOP 1 BatchId FROM dbo.FacultyAssignments WHERE SubjectId = @s', { s: fx.subjectId });
  ids = { ...fx, submissionId: sub.SubmissionId, lessonId: lesson.LessonId, batchId: fa.BatchId };
});

after(async () => {
  await cleanupFixtures();
  await stopServer();
});

// [method, path(ids), expected status in ACTORS order]
const MATRIX = [
  // content: reads
  ['GET', (i) => `/subjects/${i.subjectId}/topics`, [200, 200, 404, 200, 401]],
  ['GET', (i) => `/lessons/${i.lessonId}`, [200, 200, 404, 200, 401]],
  ['GET', () => `/lessons/${MISSING}`, [404, 404, 404, 404, 401]],
  ['GET', () => '/lessons/last', [200, 403, 403, 403, 401]],
  // content: authoring
  ['POST', () => '/subjects', [403, 403, 403, 400, 401]],
  ['PATCH', (i) => `/subjects/${i.subjectId}`, [403, 403, 403, 400, 401]],
  ['POST', (i) => `/subjects/${i.subjectId}/topics`, [403, 400, 404, 403, 401]],
  ['PATCH', (i) => `/lessons/${i.lessonId}`, [403, 200, 404, 403, 401]],
  // a wrong role gets the same 403 for a missing id as for a real one (#91)
  ['PATCH', () => `/activities/${MISSING}`, [403, 404, 404, 403, 401]],
  ['POST', () => `/activities/${MISSING}/status`, [403, 404, 404, 403, 401]],
  ['POST', () => `/topics/${MISSING}/activities`, [403, 404, 404, 403, 401]],
  ['PATCH', () => `/submissions/${MISSING}/grade`, [403, 404, 404, 403, 401]],
  // assessment: read / author
  ['GET', (i) => `/activities/${i.activityId}`, [200, 200, 404, 200, 401]],
  ['GET', () => `/activities/${MISSING}`, [404, 404, 404, 404, 401]],
  ['POST', (i) => `/topics/${i.topicId}/activities`, [403, 400, 404, 403, 401]],
  ['PATCH', (i) => `/activities/${i.activityId}`, [403, 400, 404, 403, 401]],
  ['GET', () => '/grading-queue', [403, 200, 200, 200, 401]],
  // review
  ['GET', (i) => `/activities/${i.activityId}/submissions`, [403, 200, 404, 200, 401]],
  ['PATCH', (i) => `/submissions/${i.submissionId}/grade`, [403, 400, 404, 403, 401]],
  ['GET', (i) => `/submissions/${i.submissionId}/results`, [403, 200, 404, 200, 401]],
  ['GET', (i) => `/submissions/${i.submissionId}`, [200, 200, 404, 200, 401]],
  ['GET', () => `/submissions/${MISSING}`, [404, 404, 404, 404, 401]],
  // student-only
  ['GET', (i) => `/activities/${i.activityId}/submissions/mine`, [200, 403, 403, 403, 401]],
  // admin-only
  ['GET', () => '/users', [403, 403, 403, 200, 401]],
  ['POST', () => '/assignments', [403, 403, 403, 400, 401]],
  ['PATCH', () => '/assignments/99999999', [403, 403, 403, 400, 401]],
  // analytics (Module 5)
  ['GET', () => '/progress/me', [200, 403, 403, 403, 401]],
  ['GET', () => '/recommendations/me', [200, 403, 403, 403, 401]],
  ['GET', (i) => `/analytics/batches/${i.batchId}/topics`, [403, 200, 404, 200, 401]],
  ['GET', () => '/analytics/platform', [403, 403, 403, 200, 401]],
  ['GET', (i) => `/analytics/batches/${i.batchId}/alerts`, [403, 200, 404, 200, 401]],
  ['GET', (i) => `/analytics/batches/${i.batchId}/students`, [403, 200, 404, 200, 401]],
  // telemetry events (student-only; a student with an empty body stops at validation)
  ['PATCH', (i) => `/lessons/${i.lessonId}/resources/${MISSING}`, [403, 404, 404, 403, 401]],
  ['DELETE', (i) => `/lessons/${i.lessonId}/resources/${MISSING}`, [403, 404, 404, 403, 401]],
  ['POST', (i) => `/lessons/${i.lessonId}/events`, [400, 403, 403, 403, 401]],
  ['POST', (i) => `/activities/${i.activityId}/events`, [400, 403, 403, 403, 401]],
  // AI session: students learn, faculty preview; no tutor for Admin
  ['POST', () => '/ai/sessions', [201, 201, 201, 403, 401]],
];

for (const [method, pathOf, expected] of MATRIX) {
  test(`${method} ${pathOf({ subjectId: ':subject', lessonId: ':lesson', activityId: ':activity', topicId: ':topic', submissionId: ':submission', batchId: ':batch' })}`, async () => {
    const path = `/api/v1${pathOf(ids)}`;
    const got = {};
    for (const actor of ACTORS) {
      got[actor] = (await api(method, path, { cookie: cookies[actor], ...(method !== 'GET' && { body: {} }) })).status;
    }
    assert.deepEqual(got, Object.fromEntries(ACTORS.map((a, i) => [a, expected[i]])));
  });
}
