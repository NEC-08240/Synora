import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { api, login, startServer, stopServer, unique, demoUser, createActivityFixture, cleanupFixtures } from './helpers.js';
import { queryOne } from '../src/db.js';

let admin;
let faculty;
let student;
before(async () => {
  await startServer();
  [admin, faculty, student] = await Promise.all([login('admin'), login('faculty'), login('student')]);
});
after(stopServer);

test('student sees the subjects allocated to their batch, with published topics and lessons', async () => {
  const subjects = await api('GET', '/api/v1/subjects', { cookie: student });
  assert.equal(subjects.status, 200);
  assert.deepEqual(
    subjects.body.subjects.map((s) => s.title),
    ['C Programming', 'C++ Programming', 'DBMS/SQL'],
  );
  const topics = await api('GET', `/api/v1/subjects/${subjects.body.subjects[0].subjectId}/topics`, { cookie: student });
  assert.equal(topics.status, 200);
  assert.ok(topics.body.topics.length >= 3);
  assert.ok(topics.body.topics.every((t) => t.status === 'Published'));

  const lessons = await api('GET', `/api/v1/topics/${topics.body.topics[0].topicId}/lessons`, { cookie: student });
  assert.equal(lessons.status, 200);
  assert.ok(lessons.body.lessons.length >= 1);
});

test('viewing a lesson returns its content and records a LessonViewed event for students only', async () => {
  const me = (await api('GET', '/api/v1/auth/me', { cookie: student })).body.user;
  const countBefore = (await queryOne(
    `SELECT COUNT(*) AS n FROM dbo.LearningActivity WHERE StudentId = @id AND EventType = N'LessonViewed'`,
    { id: me.userId },
  )).n;

  const topics = (await api('GET', '/api/v1/subjects/1/topics', { cookie: student })).body.topics;
  const lessons = (await api('GET', `/api/v1/topics/${topics[0].topicId}/lessons`, { cookie: student })).body.lessons;
  const lesson = await api('GET', `/api/v1/lessons/${lessons[0].lessonId}`, { cookie: student });
  assert.equal(lesson.status, 200);
  assert.ok(lesson.body.lesson.contentBody.length > 0);
  assert.ok(Array.isArray(lesson.body.lesson.resources));
  // FR1.2: resume follows the account, not the browser.
  assert.equal((await api('GET', '/api/v1/lessons/last', { cookie: student })).body.lessonId, lessons[0].lessonId);

  await api('GET', `/api/v1/lessons/${lessons[0].lessonId}`, { cookie: faculty });

  const countAfter = (await queryOne(
    `SELECT COUNT(*) AS n FROM dbo.LearningActivity WHERE StudentId = @id AND EventType = N'LessonViewed'`,
    { id: me.userId },
  )).n;
  assert.equal(countAfter, countBefore + 1);
});

test('faculty authors a draft topic and lesson that students cannot see until published', async () => {
  const tag = unique();
  const subjectId = 3;
  const existing = (await api('GET', `/api/v1/subjects/${subjectId}/topics`, { cookie: faculty })).body.topics;
  const orderIndex = Math.max(0, ...existing.map((t) => t.orderIndex)) + 1;

  const topic = await api('POST', `/api/v1/subjects/${subjectId}/topics`, {
    cookie: faculty,
    body: { title: `Draft topic ${tag}`, orderIndex },
  });
  assert.equal(topic.status, 201);
  assert.equal(topic.body.topic.status, 'Draft');
  const topicId = topic.body.topic.topicId;

  const lesson = await api('POST', `/api/v1/topics/${topicId}/lessons`, {
    cookie: faculty,
    body: { title: `Lesson ${tag}`, contentBody: '## Body', objectives: 'Learn things', orderIndex: 1 },
  });
  assert.equal(lesson.status, 201);
  const lessonId = lesson.body.lesson.lessonId;

  const studentTopics = (await api('GET', `/api/v1/subjects/${subjectId}/topics`, { cookie: student })).body.topics;
  assert.ok(!studentTopics.some((t) => t.topicId === topicId), 'draft topic hidden from students');
  assert.equal((await api('GET', `/api/v1/lessons/${lessonId}`, { cookie: student })).status, 404);

  const publishTopic = await api('PATCH', `/api/v1/topics/${topicId}`, { cookie: faculty, body: { status: 'Published' } });
  assert.equal(publishTopic.status, 200);
  const publishLesson = await api('PATCH', `/api/v1/lessons/${lessonId}`, { cookie: faculty, body: { status: 'Published' } });
  assert.equal(publishLesson.status, 200);

  const resource = await api('POST', `/api/v1/lessons/${lessonId}/resources`, {
    cookie: faculty,
    body: { resourceType: 'Link', title: 'Docs', url: 'https://example.com/docs', orderIndex: 1 },
  });
  assert.equal(resource.status, 201);
  const badUrl = await api('POST', `/api/v1/lessons/${lessonId}/resources`, {
    cookie: faculty,
    body: { resourceType: 'Link', title: 'Docs', url: 'javascript:alert(1)', orderIndex: 2 },
  });
  assert.equal(badUrl.status, 400);

  const visible = await api('GET', `/api/v1/lessons/${lessonId}`, { cookie: student });
  assert.equal(visible.status, 200);
  assert.equal(visible.body.lesson.resources.length, 1);

  const one = `/resources/${resource.body.resource.resourceId}`;
  const edited = await api('PATCH', `/api/v1/lessons/${lessonId}${one}`, { cookie: faculty, body: { title: 'New title' } });
  assert.equal(edited.body.resource.title, 'New title');
  assert.equal(edited.body.resource.url, 'https://example.com/docs');
  assert.equal((await api('PATCH', `/api/v1/lessons/${lessonId}${one}`, { cookie: faculty, body: { url: 'javascript:alert(1)' } })).status, 400);
  assert.equal((await api('DELETE', `/api/v1/lessons/${lessonId}${one}`, { cookie: student })).status, 403);
  const other = await api('POST', `/api/v1/topics/${topicId}/lessons`, { cookie: faculty, body: { title: 'Other', contentBody: 'x', orderIndex: 99 } });
  assert.equal((await api('DELETE', `/api/v1/lessons/${other.body.lesson.lessonId}${one}`, { cookie: faculty })).status, 404, 'wrong lesson');
  assert.equal((await api('DELETE', `/api/v1/lessons/${lessonId}${one}`, { cookie: faculty })).status, 204);
  assert.equal((await api('GET', `/api/v1/lessons/${lessonId}`, { cookie: student })).body.lesson.resources.length, 0);

  const dupOrder = await api('POST', `/api/v1/subjects/${subjectId}/topics`, {
    cookie: faculty,
    body: { title: 'Clash', orderIndex },
  });
  assert.equal(dupOrder.status, 409);
});

test('an empty value clears lesson content and objectives; an omitted one is kept', async () => {
  const { LessonId, ContentBody, Objectives } = await queryOne(
    `SELECT TOP 1 LessonId, ContentBody, Objectives FROM dbo.Lessons WHERE ContentBody IS NOT NULL ORDER BY LessonId`,
  );
  const patch = (body) => api('PATCH', `/api/v1/lessons/${LessonId}`, { cookie: faculty, body });
  const read = () => queryOne(`SELECT ContentBody, Objectives FROM dbo.Lessons WHERE LessonId = @id`, { id: LessonId });
  try {
    assert.equal((await patch({ objectives: 'Kept' })).status, 200);
    assert.equal((await read()).ContentBody, ContentBody);
    assert.equal((await patch({ contentBody: '', objectives: null })).status, 200);
    assert.deepEqual(await read(), { ContentBody: null, Objectives: null });
  } finally {
    await patch({ contentBody: ContentBody, objectives: Objectives });
  }
});

test('authoring authorisation: students are refused, faculty need an allocation', async () => {
  assert.equal(
    (await api('POST', '/api/v1/subjects/1/topics', { cookie: student, body: { title: 'x', orderIndex: 99 } })).status,
    403,
  );
  const tag = unique();
  const other = await api('POST', '/api/v1/users', {
    cookie: admin,
    body: { name: 'Unassigned Faculty', email: `uf-${tag}@synora.local`, password: 'Password123', role: 'Faculty' },
  });
  const otherLogin = await api('POST', '/api/v1/auth/login', { body: { email: other.body.user.email, password: 'Password123' } });
  const res = await api('POST', '/api/v1/subjects/1/topics', { cookie: otherLogin.cookie, body: { title: 'x', orderIndex: 99 } });
  assert.equal(res.status, 404);
  assert.deepEqual((await api('GET', '/api/v1/subjects', { cookie: otherLogin.cookie })).body.subjects, []);
});

test('a student with no batch sees no subjects and cannot read topics', async () => {
  const tag = unique();
  const email = `nobatch-${tag}@synora.local`;
  await api('POST', '/api/v1/users', { cookie: admin, body: { name: 'No Batch', email, password: 'Password123', role: 'Student' } });
  const cookie = (await api('POST', '/api/v1/auth/login', { body: { email, password: 'Password123' } })).cookie;
  assert.deepEqual((await api('GET', '/api/v1/subjects', { cookie })).body.subjects, []);
  const foreign = await api('GET', '/api/v1/subjects/1/topics', { cookie });
  const missing = await api('GET', '/api/v1/subjects/2000000000/topics', { cookie });
  assert.equal(foreign.status, 404);
  assert.deepEqual(foreign.body, missing.body, 'not yours must look exactly like not there (#91)');
});

test('shared subject: any faculty assigned to it may author', async () => {
  const tag = unique();
  const mk = async (body, path = 'users') => (await api('POST', `/api/v1/${path}`, { cookie: admin, body })).body;
  const subject = { subjectId: (await queryOne("INSERT INTO dbo.Subjects (Title, Status) OUTPUT INSERTED.SubjectId VALUES (@t, N'Active')", { t: `Shared ${tag}` })).SubjectId };
  const [b1, b2] = [(await mk({ name: `B1 ${tag}`, academicYear: '2026-27' }, 'batches')).batch, (await mk({ name: `B2 ${tag}`, academicYear: '2026-27' }, 'batches')).batch];
  const makeFaculty = async (n) => {
    const email = `sf${n}-${tag}@synora.local`;
    const u = (await mk({ name: `SF${n}`, email, password: 'Password123', role: 'Faculty' })).user;
    return { id: u.userId, cookie: (await api('POST', '/api/v1/auth/login', { body: { email, password: 'Password123' } })).cookie };
  };
  const [f1, f2] = [await makeFaculty(1), await makeFaculty(2)];
  const assign = (batchId, f) => api('POST', '/api/v1/assignments', { cookie: admin, body: { batchId, subjectId: subject.subjectId, facultyId: f.id } });
  const author = (cookie, orderIndex = 1) => api('POST', `/api/v1/subjects/${subject.subjectId}/topics`, { cookie, body: { title: 't', orderIndex } });

  assert.equal((await author(f1.cookie)).status, 404, 'unassigned faculty refused');
  await assign(b1.batchId, f1);
  assert.equal((await author(f1.cookie)).status, 201, 'assigned in the only batch: allowed');
  await assign(b2.batchId, f2);
  assert.equal((await author(f1.cookie, 2)).status, 201, 'a second batch with someone else does not block');
  assert.equal((await author(f2.cookie, 3)).status, 201, 'and the other faculty may author too');
  assert.equal((await api('GET', `/api/v1/subjects/${subject.subjectId}/topics`, { cookie: f1.cookie })).status, 200, 'read access is unchanged');
  assert.equal((await author(admin, 4)).status, 403, 'admin does not author');
});

test('admin creates and renames a subject; a duplicate title is 409', async () => {
  const admin = await login('admin');
  const title = `New ${unique()}`;
  const made = await api('POST', '/api/v1/subjects', { cookie: admin, body: { title } });
  assert.equal(made.status, 201);
  assert.equal(made.body.subject.status, 'Active');
  try {
    assert.equal((await api('POST', '/api/v1/subjects', { cookie: admin, body: { title } })).status, 409);
    const renamed = await api('PATCH', `/api/v1/subjects/${made.body.subject.subjectId}`, { cookie: admin, body: { title: `${title} II` } });
    assert.equal(renamed.status, 200);
    assert.equal(renamed.body.subject.title, `${title} II`);
  } finally {
    await queryOne('DELETE FROM dbo.Subjects WHERE SubjectId = @id', { id: made.body.subject.subjectId });
  }
});

test('archived subjects, coding-language renames and allocations protect student records', async () => {
  const title = `C ${unique()}`;
  const made = await api('POST', '/api/v1/subjects', { cookie: admin, body: { title } });
  const subjectId = made.body.subject.subjectId;
  const { BatchId: batchId } = await demoUser('student');
  const { UserId: facultyId } = await demoUser('faculty');
  const email = `fx-${unique()}@synora.local`;
  const other = await api('POST', '/api/v1/users', { cookie: admin, body: { name: 'fx', email, password: `Fx9${unique()}aA`, role: 'Faculty' } });
  const otherId = other.body.user.userId;
  const allocated = await api('POST', '/api/v1/assignments', { cookie: admin, body: { batchId, subjectId, facultyId } });
  const id = allocated.body.assignment.assignmentId;
  try {
    await createActivityFixture({ type: 'Coding', subject: title });
    const { activityId } = await createActivityFixture({ type: 'Assignment', subject: title });
    const rename = await api('PATCH', `/api/v1/subjects/${subjectId}`, { cookie: admin, body: { title: `Java ${unique()}` } });
    assert.equal(rename.status, 409);

    const draft = () => api('PUT', `/api/v1/activities/${activityId}/draft`, { cookie: student, body: { content: 'x' } });
    const submit = () => api('POST', `/api/v1/activities/${activityId}/submissions`, { cookie: student, body: { content: 'x' } });
    assert.equal((await draft()).status, 200);
    await api('PATCH', `/api/v1/subjects/${subjectId}`, { cookie: admin, body: { status: 'Archived' } });
    assert.equal((await draft()).status, 404);
    assert.equal((await submit()).status, 409);
    assert.equal((await api('GET', `/api/v1/activities/${activityId}`, { cookie: student })).status, 404);
    assert.equal((await api('DELETE', `/api/v1/assignments/${id}`, { cookie: admin })).status, 409); // the saved draft
    await api('PATCH', `/api/v1/subjects/${subjectId}`, { cookie: admin, body: { status: 'Active' } });

    const moved = await api('PATCH', `/api/v1/assignments/${id}`, { cookie: admin, body: { facultyId: otherId } });
    assert.equal(moved.body.assignment.facultyId, otherId);

    await queryOne(
      `INSERT dbo.Submissions (ActivityId, StudentId, AttemptNo, SubmittedContent, Status) OUTPUT INSERTED.SubmissionId
       SELECT @activityId, UserId, 1, N'x', N'Submitted' FROM dbo.Users WHERE BatchId = @batchId AND UserId =
         (SELECT MIN(UserId) FROM dbo.Users WHERE BatchId = @batchId)`,
      { activityId, batchId },
    );
    assert.equal((await api('DELETE', `/api/v1/assignments/${id}`, { cookie: admin })).status, 409);
  } finally {
    await cleanupFixtures();
    await queryOne('DELETE dbo.FacultyAssignments WHERE SubjectId = @subjectId', { subjectId });
    await queryOne('DELETE dbo.Subjects WHERE SubjectId = @subjectId', { subjectId });
    await queryOne('DELETE dbo.Users WHERE Email = @email', { email });
  }
});
