import { Router } from 'express';
import { isUniqueViolation, query, queryOne } from '../db.js';
import { badRequest, conflict, notFound } from '../http.js';
import { idParam, validate } from '../validate.js';
import { requireRole } from '../auth/middleware.js';
import { assertAssignedToSubject } from '../auth/access.js';
import { ROLE } from '../auth/roles.js';
import { starterFromBody } from '../lessonStarter.js';
import { languageOfTitle } from '../assessment/grader.js';

/**
 * Course content: Subjects -> Topics -> Lessons (+ LessonResources).
 * Students read Published content for subjects allocated to their batch (via FacultyAssignments)
 * and generate LessonViewed events. Faculty author topics/lessons for subjects they are assigned to.
 * Administrators can read everything.
 */
export const contentRouter = Router();

const CONTENT_STATUSES = ['Draft', 'Published', 'Archived'];

const topicDto = (t) => ({
  topicId: t.TopicId,
  subjectId: t.SubjectId,
  title: t.Title,
  orderIndex: t.OrderIndex,
  status: t.Status,
  lessonCount: t.LessonCount,
  openActivities: t.OpenActivities,
});
const lessonDto = (l) => ({
  lessonId: l.LessonId,
  topicId: l.TopicId,
  title: l.Title,
  objectives: l.Objectives,
  orderIndex: l.OrderIndex,
  status: l.Status,
});
const resourceDto = (r) => ({
  resourceId: r.ResourceId,
  resourceType: r.ResourceType,
  title: r.Title,
  url: r.Url,
  orderIndex: r.OrderIndex,
});

/* ------------------------------ access helpers ------------------------------ */

const isStudent = (user) => user.RoleName === ROLE.STUDENT;

/** Students only see Published rows; faculty/admin see every status. */
const statusFilter = (user, alias) => (isStudent(user) ? `AND ${alias}.Status = N'Published'` : '');

/** 404 unless the user may read this subject (students: allocated to their batch; faculty: assigned to it). */
async function assertCanReadSubject(user, subjectId, what = 'Subject') {
  if (!isStudent(user)) return assertAssignedToSubject(user, subjectId, what);
  const row = await queryOne(
    `SELECT 1 AS ok FROM dbo.FacultyAssignments WHERE SubjectId = @subjectId AND BatchId = @batchId`,
    { subjectId, batchId: user.BatchId ?? -1 },
  );
  if (!row) throw notFound(`${what} not found`);
}

/** Archived subjects are closed to student lessons; their grades and submitted work stay readable elsewhere. */
async function assertSubjectActive(subjectId) {
  const row = await queryOne(`SELECT 1 AS ok FROM dbo.Subjects WHERE SubjectId = @subjectId AND Status = N'Active'`, { subjectId });
  if (!row) throw notFound('Lesson not found');
}

/** Authoring is shared: any faculty assigned to the subject may edit it, even when another teaches a different batch. */
async function assertCanAuthorSubject(user, subjectId, what = 'Subject') {
  await assertAssignedToSubject(user, subjectId, what);
}

async function loadTopic(topicId) {
  const topic = await queryOne(`SELECT * FROM dbo.Topics WHERE TopicId = @id`, { id: topicId });
  if (!topic) throw notFound('Topic not found');
  return topic;
}

async function loadLesson(lessonId) {
  const lesson = await queryOne(
    `SELECT l.*, t.SubjectId, t.Status AS TopicStatus, s.Title AS SubjectTitle FROM dbo.Lessons l JOIN dbo.Topics t ON t.TopicId = l.TopicId JOIN dbo.Subjects s ON s.SubjectId = t.SubjectId WHERE l.LessonId = @id`,
    { id: lessonId },
  );
  if (!lesson) throw notFound('Lesson not found');
  return lesson;
}

async function assertCanReadLesson(user, lessonId) {
  const lesson = await loadLesson(lessonId);
  await assertCanReadSubject(user, lesson.SubjectId, 'Lesson');
  if (isStudent(user) && (lesson.Status !== 'Published' || lesson.TopicStatus !== 'Published')) throw notFound('Lesson not found');
  if (isStudent(user)) await assertSubjectActive(lesson.SubjectId);
  return lesson;
}

/* --------------------------------- subjects --------------------------------- */

contentRouter.get('/subjects', async (req, res) => {
  const scope = isStudent(req.user)
    ? `WHERE s.Status = N'Active' AND EXISTS (SELECT 1 FROM dbo.FacultyAssignments fa WHERE fa.SubjectId = s.SubjectId AND fa.BatchId = @batchId)`
    : req.user.RoleName === ROLE.FACULTY
      ? `WHERE EXISTS (SELECT 1 FROM dbo.FacultyAssignments fa WHERE fa.SubjectId = s.SubjectId AND fa.FacultyId = @me)`
      : '';
  const rows = await query(
    `SELECT s.SubjectId, s.Title, s.Description, s.Status,
            (SELECT COUNT(*) FROM dbo.Topics t WHERE t.SubjectId = s.SubjectId ${statusFilter(req.user, 't')}) AS TopicCount
       FROM dbo.Subjects s ${scope} ORDER BY s.SubjectId`,
    { batchId: req.user.BatchId ?? -1, me: req.user.UserId },
  );
  res.json({
    subjects: rows.map((s) => ({
      subjectId: s.SubjectId,
      title: s.Title,
      description: s.Description,
      status: s.Status,
      topicCount: s.TopicCount,
    })),
  });
});

/* ---------------------------------- topics ---------------------------------- */

const SUBJECT_FIELDS = { title: { type: 'string', max: 150 }, description: { type: 'string', max: 1000 } };
const SUBJECT_OUTPUT = 'OUTPUT INSERTED.SubjectId AS subjectId, INSERTED.Title AS title, INSERTED.Description AS description, INSERTED.Status AS status';

/** Runs a subject write; a duplicate title becomes 409. */
async function writeSubject(sqlText, params) {
  try {
    return await queryOne(sqlText, params);
  } catch (err) {
    if (isUniqueViolation(err)) throw conflict('A subject with this title already exists');
    throw err;
  }
}

contentRouter.post('/subjects', requireRole(ROLE.ADMIN), async (req, res) => {
  const body = validate(req.body, { ...SUBJECT_FIELDS, title: { ...SUBJECT_FIELDS.title, required: true } });
  const subject = await writeSubject(
    `INSERT INTO dbo.Subjects (Title, Description, Status) ${SUBJECT_OUTPUT} VALUES (@title, @description, N'Active')`,
    { title: body.title, description: body.description ?? null },
  );
  res.status(201).json({ subject });
});

contentRouter.patch('/subjects/:id', requireRole(ROLE.ADMIN), async (req, res) => {
  const subjectId = idParam(req.params.id, 'subject id');
  // Subjects are archived, never deleted (FR4.7).
  const body = validate(req.body, { ...SUBJECT_FIELDS, status: { type: 'enum', values: ['Active', 'Archived'] } });
  if (!body.title && !body.description && !body.status) throw badRequest('Nothing to update');
  if (body.title) {
    // Code grading takes its language from the title, so a rename must not change it under existing Coding activities.
    const current = await queryOne(
      `SELECT s.Title, (SELECT COUNT(*) FROM dbo.Activities a JOIN dbo.Topics t ON t.TopicId = a.TopicId
                         WHERE t.SubjectId = s.SubjectId AND a.ActivityType = N'Coding') AS Coding
         FROM dbo.Subjects s WHERE s.SubjectId = @subjectId`,
      { subjectId },
    );
    if (current?.Coding && languageOfTitle(current.Title) && languageOfTitle(current.Title) !== languageOfTitle(body.title)) {
      throw conflict('This subject has coding activities: keep "C" or "C++" at the start of its title');
    }
  }
  const subject = await writeSubject(
    `UPDATE dbo.Subjects SET Title = COALESCE(@title, Title), Description = COALESCE(@description, Description),
            Status = COALESCE(@status, Status)
     ${SUBJECT_OUTPUT} WHERE SubjectId = @subjectId`,
    { subjectId, title: body.title ?? null, description: body.description ?? null, status: body.status ?? null },
  );
  if (!subject) throw notFound('Subject not found');
  res.json({ subject });
});

contentRouter.get('/subjects/:id/topics', async (req, res) => {
  const subjectId = idParam(req.params.id, 'subject id');
  await assertCanReadSubject(req.user, subjectId);
  // Published graded work this student has not submitted yet; staff do not get the field.
  const openCount = isStudent(req.user)
    ? `, (SELECT COUNT(*) FROM dbo.Activities a WHERE a.TopicId = t.TopicId AND a.Status = N'Published' AND a.IsGraded = 1
         AND NOT EXISTS (SELECT 1 FROM dbo.Submissions x WHERE x.ActivityId = a.ActivityId AND x.StudentId = @userId)) AS OpenActivities`
    : '';
  const rows = await query(
    `SELECT t.*, (SELECT COUNT(*) FROM dbo.Lessons l WHERE l.TopicId = t.TopicId ${statusFilter(req.user, 'l')}) AS LessonCount${openCount}
       FROM dbo.Topics t WHERE t.SubjectId = @subjectId ${statusFilter(req.user, 't')} ORDER BY t.OrderIndex`,
    { subjectId, userId: req.user.UserId },
  );
  res.json({ topics: rows.map(topicDto) });
});

contentRouter.post('/subjects/:id/topics', requireRole(ROLE.FACULTY), async (req, res) => {
  const subjectId = idParam(req.params.id, 'subject id');
  await assertCanAuthorSubject(req.user, subjectId);
  const body = validate(req.body, {
    title: { type: 'string', required: true, max: 150 },
    orderIndex: { type: 'int', required: true, min: 1 },
    status: { type: 'enum', values: CONTENT_STATUSES },
  });
  const inserted = await queryOne(
    `INSERT INTO dbo.Topics (SubjectId, Title, OrderIndex, Status, CreatedBy) OUTPUT INSERTED.TopicId
     VALUES (@subjectId, @title, @orderIndex, @status, @by)`,
    { subjectId, title: body.title, orderIndex: body.orderIndex, status: body.status ?? 'Draft', by: req.user.UserId },
  );
  res.status(201).json({ topic: topicDto({ ...(await loadTopic(inserted.TopicId)), LessonCount: 0 }) });
});

contentRouter.patch('/topics/:id', requireRole(ROLE.FACULTY), async (req, res) => {
  const topicId = idParam(req.params.id, 'topic id');
  const topic = await loadTopic(topicId);
  await assertCanAuthorSubject(req.user, topic.SubjectId, 'Topic');
  const body = validate(req.body, {
    title: { type: 'string', max: 150 },
    orderIndex: { type: 'int', min: 1 },
    status: { type: 'enum', values: CONTENT_STATUSES },
  });
  await query(
    `UPDATE dbo.Topics SET Title = COALESCE(@title, Title), OrderIndex = COALESCE(@orderIndex, OrderIndex),
        Status = COALESCE(@status, Status) WHERE TopicId = @id`,
    { id: topicId, title: body.title ?? null, orderIndex: body.orderIndex ?? null, status: body.status ?? null },
  );
  res.json({ topic: topicDto(await loadTopic(topicId)) });
});

/* ---------------------------------- lessons --------------------------------- */

contentRouter.get('/topics/:id/lessons', async (req, res) => {
  const topicId = idParam(req.params.id, 'topic id');
  const topic = await loadTopic(topicId);
  await assertCanReadSubject(req.user, topic.SubjectId, 'Topic');
  if (isStudent(req.user) && topic.Status !== 'Published') throw notFound('Topic not found');
  const rows = await query(
    `SELECT LessonId, TopicId, Title, Objectives, OrderIndex, Status FROM dbo.Lessons
      WHERE TopicId = @topicId ${statusFilter(req.user, 'Lessons')} ORDER BY OrderIndex`,
    { topicId },
  );
  res.json({ lessons: rows.map(lessonDto) });
});

// The lesson this student last opened and can still read, on any device (FR1.2).
contentRouter.get('/lessons/last', requireRole(ROLE.STUDENT), async (req, res) => {
  const row = await queryOne(
    `SELECT TOP 1 a.LessonId FROM dbo.LearningActivity a
       JOIN dbo.Lessons l ON l.LessonId = a.LessonId AND l.Status = N'Published'
       JOIN dbo.Topics t ON t.TopicId = l.TopicId AND t.Status = N'Published'
       JOIN dbo.Subjects s ON s.SubjectId = t.SubjectId AND s.Status = N'Active'
      WHERE a.StudentId = @sid AND a.EventType = N'LessonViewed'
        AND EXISTS (SELECT 1 FROM dbo.FacultyAssignments f WHERE f.SubjectId = t.SubjectId AND f.BatchId = @batchId)
      ORDER BY a.OccurredAt DESC, a.EventId DESC`,
    { sid: req.user.UserId, batchId: req.user.BatchId ?? -1 },
  );
  res.json({ lessonId: row?.LessonId ?? null });
});

contentRouter.get('/lessons/:id', async (req, res) => {
  const lessonId = idParam(req.params.id, 'lesson id');
  const lesson = await assertCanReadLesson(req.user, lessonId);
  const resources = await query(`SELECT * FROM dbo.LessonResources WHERE LessonId = @id ORDER BY OrderIndex`, { id: lessonId });
  if (isStudent(req.user)) {
    // Telemetry must not stop the student reading the lesson.
    await query(`INSERT INTO dbo.LearningActivity (StudentId, EventType, LessonId) VALUES (@sid, N'LessonViewed', @lid)`, {
      sid: req.user.UserId,
      lid: lessonId,
    }).catch((err) => console.error('LessonViewed not recorded:', err.message));
  }
  res.json({ lesson: { ...lessonDto(lesson), contentBody: lesson.ContentBody, subjectTitle: lesson.SubjectTitle, starter: starterFromBody(lesson.ContentBody), resources: resources.map(resourceDto) } });
});

// shortcut: the 60 s dedupe is check-then-insert, not atomic; two simultaneous posts can both land (harmless for analytics).
contentRouter.post('/lessons/:id/events', requireRole(ROLE.STUDENT), async (req, res) => {
  const lessonId = idParam(req.params.id, 'lesson id');
  validate(req.body, { eventType: { type: 'enum', required: true, values: ['LessonViewed'] } });
  const lesson = await loadLesson(lessonId);
  await assertCanReadSubject(req.user, lesson.SubjectId, 'Lesson');
  if (lesson.Status !== 'Published' || lesson.TopicStatus !== 'Published') throw notFound('Lesson not found');
  await assertSubjectActive(lesson.SubjectId);
  const params = { sid: req.user.UserId, lid: lessonId };
  const recent = await queryOne(
    `SELECT 1 AS hit FROM dbo.LearningActivity WHERE StudentId = @sid AND LessonId = @lid AND EventType = N'LessonViewed' AND OccurredAt > DATEADD(SECOND, -60, SYSUTCDATETIME())`,
    params,
  );
  if (recent) return res.status(204).end();
  await query(`INSERT INTO dbo.LearningActivity (StudentId, EventType, LessonId) VALUES (@sid, N'LessonViewed', @lid)`, params);
  res.status(201).json({ recorded: true });
});

contentRouter.post('/topics/:id/lessons', requireRole(ROLE.FACULTY), async (req, res) => {
  const topicId = idParam(req.params.id, 'topic id');
  const topic = await loadTopic(topicId);
  await assertCanAuthorSubject(req.user, topic.SubjectId, 'Topic');
  const body = validate(req.body, {
    title: { type: 'string', required: true, max: 150 },
    contentBody: { type: 'string', max: 200000 },
    objectives: { type: 'string', max: 4000 },
    orderIndex: { type: 'int', required: true, min: 1 },
    status: { type: 'enum', values: CONTENT_STATUSES },
  });
  const inserted = await queryOne(
    `INSERT INTO dbo.Lessons (TopicId, Title, ContentBody, Objectives, OrderIndex, Status) OUTPUT INSERTED.LessonId
     VALUES (@topicId, @title, @contentBody, @objectives, @orderIndex, @status)`,
    {
      topicId,
      title: body.title,
      contentBody: body.contentBody ?? null,
      objectives: body.objectives ?? null,
      orderIndex: body.orderIndex,
      status: body.status ?? 'Draft',
    },
  );
  const lesson = await loadLesson(inserted.LessonId);
  res.status(201).json({ lesson: { ...lessonDto(lesson), contentBody: lesson.ContentBody, resources: [] } });
});

contentRouter.patch('/lessons/:id', requireRole(ROLE.FACULTY), async (req, res) => {
  const lessonId = idParam(req.params.id, 'lesson id');
  const existing = await loadLesson(lessonId);
  await assertCanAuthorSubject(req.user, existing.SubjectId, 'Lesson');
  const body = validate(req.body, {
    title: { type: 'string', max: 150 },
    contentBody: { type: 'string', max: 200000 },
    objectives: { type: 'string', max: 4000 },
    orderIndex: { type: 'int', min: 1 },
    status: { type: 'enum', values: CONTENT_STATUSES },
  });
  // Sending '' or null empties a field; leaving it out keeps the current value.
  const cleared = (key) => Number(req.body[key] === '' || req.body[key] === null);
  await query(
    `UPDATE dbo.Lessons SET Title = COALESCE(@title, Title),
        ContentBody = CASE WHEN @clearBody = 1 THEN NULL ELSE COALESCE(@contentBody, ContentBody) END,
        Objectives = CASE WHEN @clearObjectives = 1 THEN NULL ELSE COALESCE(@objectives, Objectives) END, OrderIndex = COALESCE(@orderIndex, OrderIndex),
        Status = COALESCE(@status, Status) WHERE LessonId = @id`,
    {
      id: lessonId,
      title: body.title ?? null,
      clearBody: cleared('contentBody'),
      clearObjectives: cleared('objectives'),
      contentBody: body.contentBody ?? null,
      objectives: body.objectives ?? null,
      orderIndex: body.orderIndex ?? null,
      status: body.status ?? null,
    },
  );
  const lesson = await loadLesson(lessonId);
  const resources = await query(`SELECT * FROM dbo.LessonResources WHERE LessonId = @id ORDER BY OrderIndex`, { id: lessonId });
  res.json({ lesson: { ...lessonDto(lesson), contentBody: lesson.ContentBody, resources: resources.map(resourceDto) } });
});

contentRouter.post('/lessons/:id/resources', requireRole(ROLE.FACULTY), async (req, res) => {
  const lessonId = idParam(req.params.id, 'lesson id');
  const lesson = await loadLesson(lessonId);
  await assertCanAuthorSubject(req.user, lesson.SubjectId, 'Lesson');
  const body = validate(req.body, {
    resourceType: { type: 'enum', required: true, values: ['Image', 'Video', 'Link'] },
    title: { type: 'string', required: true, max: 150 },
    url: { type: 'string', required: true, max: 500 },
    orderIndex: { type: 'int', required: true, min: 1 },
  });
  if (!/^https?:\/\//i.test(body.url)) throw badRequest('Validation failed', { url: 'must start with http:// or https://' });
  const inserted = await queryOne(
    `INSERT INTO dbo.LessonResources (LessonId, ResourceType, Title, Url, OrderIndex) OUTPUT INSERTED.ResourceId
     VALUES (@lessonId, @type, @title, @url, @orderIndex)`,
    { lessonId, type: body.resourceType, title: body.title, url: body.url, orderIndex: body.orderIndex },
  );
  const row = await queryOne(`SELECT * FROM dbo.LessonResources WHERE ResourceId = @id`, { id: inserted.ResourceId });
  res.status(201).json({ resource: resourceDto(row) });
});

// 404 before anything else, including a resource that belongs to another lesson.
async function authorResource(req) {
  const lessonId = idParam(req.params.id, 'lesson id');
  const id = idParam(req.params.resourceId, 'resource id');
  const lesson = await loadLesson(lessonId);
  await assertCanAuthorSubject(req.user, lesson.SubjectId, 'Lesson');
  const row = await queryOne(`SELECT * FROM dbo.LessonResources WHERE ResourceId = @id AND LessonId = @lessonId`, { id, lessonId });
  if (!row) throw notFound('Resource not found');
  return row;
}

contentRouter.patch('/lessons/:id/resources/:resourceId', requireRole(ROLE.FACULTY), async (req, res) => {
  const { ResourceId } = await authorResource(req);
  const body = validate(req.body, {
    resourceType: { type: 'enum', values: ['Image', 'Video', 'Link'] },
    title: { type: 'string', max: 150 },
    url: { type: 'string', max: 500 },
  });
  if (body.url != null && !/^https?:\/\//i.test(body.url)) throw badRequest('Validation failed', { url: 'must start with http:// or https://' });
  await query(
    `UPDATE dbo.LessonResources SET ResourceType = COALESCE(@type, ResourceType), Title = COALESCE(@title, Title), Url = COALESCE(@url, Url)
     WHERE ResourceId = @id`,
    { id: ResourceId, type: body.resourceType ?? null, title: body.title ?? null, url: body.url ?? null },
  );
  const row = await queryOne(`SELECT * FROM dbo.LessonResources WHERE ResourceId = @id`, { id: ResourceId });
  res.json({ resource: resourceDto(row) });
});

contentRouter.delete('/lessons/:id/resources/:resourceId', requireRole(ROLE.FACULTY), async (req, res) => {
  const { ResourceId } = await authorResource(req);
  await query(`DELETE dbo.LessonResources WHERE ResourceId = @id`, { id: ResourceId });
  res.status(204).end();
});

// Shared with the assessment module so it applies the same scope rules (it adds its own Admin handling).
export { isStudent, assertCanReadSubject, assertCanReadLesson, assertCanAuthorSubject };
