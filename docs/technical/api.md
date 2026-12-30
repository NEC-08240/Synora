# REST API reference

Every HTTP route mounted by `backend/src/app.js` under `/api/v1`. Derived from route code (issue #63). The WebSocket relay and its message protocol are in [ai-session-protocol.md](ai-session-protocol.md). Role-by-endpoint expectations are in [rbac-matrix.md](rbac-matrix.md), which is enforced by `backend/test/role-matrix.test.js`.

Entries marked **UNVERIFIED** were not confirmed from code in this pass.

## Conventions

- Base path `/api/v1`. JSON bodies, `express.json({ limit: '1mb' })`.
- Auth is the `synora_token` cookie. `requireAuth` returns 401 `Session expired, invalid, or account not active` when it is missing or invalid.
- `requireRole(...)` returns 403 `Requires role: <A or B>` for a wrong role.
- Body validation (`backend/src/validate.js`) returns 400 `Validation failed` with `details` per field. A non-object body returns 400 `Request body must be a JSON object`. Strings are trimmed.
- Malformed JSON returns 400 `Malformed JSON body`. Unknown paths return 404 `{ "error": "Route not found" }`.
- Unique-key violation returns 409 `A record with the same unique value already exists`. Foreign-key violation returns 409 `Operation violates a reference to another record`. Any other error returns 500 `Internal server error`.
- Error body shape: `{ "error": "<message>", "details"?: {...} }`.
- Roles: `Student`, `Faculty`, `Administrator`. Abbreviated below as Stu, Fac, Admin.
- Rate limits (60 s windows, per user or IP): execute, AI sessions, submit, login. The 429 body text is UNVERIFIED (`backend/src/rateLimit.js` not read).

## Health

### GET /api/v1/health
- Roles: none (public).
- Response 200: `{ "status": "ok" }`.

## Auth (`backend/src/auth/routes.js`)

### POST /api/v1/auth/login
- Roles: none. Per-IP limit applied first (`loginLimit`).
- Body: `email` string, required, max 255. `password` string, required, max 200.
- Response 200: `{ "user": { userId, name, email, role, batchId } }`. Sets the `synora_token` cookie.
- Errors: 400 `Validation failed`. 401 `Invalid email or password` (same for unknown email). 401 `Account is not active`. 429 `Too many failed sign-in attempts. Try again later.` (account/IP lockout).

### POST /api/v1/auth/logout
- Roles: none. Revokes the presented token.
- Response 204.

### GET /api/v1/auth/me
- Roles: any authenticated user.
- Response 200: `{ "user": { userId, name, email, role, batchId } }`.
- Errors: 401 from `requireAuth`.

## Users (`backend/src/routes/users.js`)

All routes: `requireAuth` then `usersRouter.use(requireRole(Administrator))`. Roles: Admin only.

### GET /api/v1/users
- Response 200: `{ "users": [ { userId, name, email, role, batchId, status, createdAt } ] }`.

### POST /api/v1/users
- Body: `name` string, required, max 100. `email` string, required, max 255, must contain `@`. `password` string, required, max 200, min 8. `role` enum `Student|Faculty|Administrator`, required. `batchId` int >= 1, optional, Student only.
- Response 201: `{ "user": {...} }`.
- Errors: 400 `Validation failed`. 409 on duplicate email (unique violation).

### PATCH /api/v1/users/:id
- Body (all optional): `name` string max 100. `status` enum `Active|Suspended|Archived`. `batchId` int >= 1, or `null` to clear (Student only). `password` string min 8, max 200.
- Response 200: `{ "user": {...} }`.
- Errors: 400 `Validation failed`. 404 `User not found`.

## Batches (`backend/src/routes/batches.js`)

### GET /api/v1/batches
- Roles: Admin, Fac.
- Response 200: `{ "batches": [ {...} ] }`, ordered by AcademicYear desc, Name. Each item includes `studentCount`.

### POST /api/v1/batches
- Roles: Admin.
- Body: `name` string required max 100. `academicYear` string required max 20.
- Response 201: `{ "batch": {...} }`.
- Errors: 400 `Validation failed`.

### PATCH /api/v1/batches/:id
- Roles: Admin.
- Body (all optional): `name` string max 100. `academicYear` string max 20. `status` enum `Active|Archived`.
- Response 200: `{ "batch": {...} }`.
- Errors: 400 `Validation failed`. 404 `Batch not found`.

## Assignments (`backend/src/routes/assignments.js`)

### GET /api/v1/assignments
- Roles: Admin, Fac. Faculty sees only rows with `FacultyId` equal to self.
- Response 200: `{ "assignments": [ {...} ] }`.

### POST /api/v1/assignments
- Roles: Admin.
- Body: `batchId` int required >= 1. `subjectId` int required >= 1. `facultyId` int required >= 1.
- Response 201: `{ "assignment": {...} }`.
- Errors: 400 `Validation failed` with `{ facultyId: "must be an active Faculty user" }` when the target is not an active Faculty user.

### PATCH /api/v1/assignments/:id
- Roles: Admin. Body: `facultyId` int, required, an active faculty user. Changes who teaches an allocation.
- Response 200: `{ "assignment": {...} }`. Errors: 400, 404.

### DELETE /api/v1/assignments/:id
- 409 if students of that batch have submissions or saved drafts in the subject; use PATCH to change the faculty, or archive the subject.
- Roles: Admin.
- Response 204.
- Errors: 404 `Assignment not found`.

## Content (`backend/src/routes/content.js`)

Mounted under `requireAuth` with `/api/v1`. Per-route role rules are below. Scope checks use `assertCanReadSubject` / `assertCanAuthorSubject`. Students only see `Published` content.

### GET /api/v1/subjects
- Roles: any authenticated. Students: Active subjects allocated to their batch. Faculty: subjects they are assigned to. Admin: all.
- Response 200: `{ "subjects": [ { subjectId, title, description, status, topicCount } ] }`.

### POST /api/v1/subjects
- Roles: Administrator only.
- Body: `title` string, required, max 150, unique; `description` string, optional, max 1000.
- 201: `{ subject: { subjectId, title, description, status } }`. 409 if the title exists.

### PATCH /api/v1/subjects/:id
- Roles: Administrator only.
- Body (at least one): `title`, `description`, `status` enum `Active|Archived`. Archived subjects leave student lists and take no new drafts or attempts; past grades stay readable.
- 200: `{ subject }`. 404 unknown id. 409 if the title exists, or if a rename would change the code language under existing Coding activities.

### GET /api/v1/subjects/:id/topics
- Roles: any authenticated, subject-scope check.
- Response 200: `{ "topics": [ {...} ] }`, each with `lessonCount`, ordered by OrderIndex. Students also get `openActivities`: published graded activities in the topic they have not submitted.

### POST /api/v1/subjects/:id/topics
- Roles: Fac (admin does not author). Authoring scope check (`assertCanAuthorSubject`).
- Body: `title` string required max 150. `orderIndex` int required >= 1. `status` enum from `CONTENT_STATUSES`, optional (default `Draft`).
- Response 201: `{ "topic": {...} }`.
- Errors: 400 `Validation failed`.

### PATCH /api/v1/topics/:id
- Roles: Fac (admin does not author). Authoring scope check.
- Body (all optional): `title` string max 150. `orderIndex` int >= 1. `status` enum `CONTENT_STATUSES`.
- Response 200: `{ "topic": {...} }`.
- Errors: 400 `Validation failed`. 404 if topic not found (via `loadTopic`).

### GET /api/v1/topics/:id/lessons
- Roles: any authenticated, subject-scope check. Students get 404 `Topic not found` when the topic is not Published.
- Response 200: `{ "lessons": [ { lessonId, topicId, title, objectives, orderIndex, status } ] }`.

### GET /api/v1/lessons/:id
- Roles: any authenticated, subject-scope check. Students get 404 `Lesson not found` unless both lesson and topic are Published.
- Side effect: students create a `LearningActivity` row with `EventType` `LessonViewed`.
- Response 200: `{ "lesson": { ...lessonDto, contentBody, resources: [ {...} ] } }`.

### POST /api/v1/lessons/:id/events
- Roles: Student only (403 `Requires role: Student` otherwise). Subject-scope check; 404 `Lesson not found` unless lesson and topic are Published.
- Body: `eventType` enum `LessonViewed` required; anything else is 400 `Validation failed`.
- Writes `LearningActivity` (`EventType` `LessonViewed`, `LessonId`, caller's `StudentId`). A repeat post for the same student and lesson within 60 s is not stored.
- Response 201: `{ "recorded": true }`. Response 204 (no body) for a duplicate within 60 s.

### POST /api/v1/topics/:id/lessons
- Roles: Fac (admin does not author). Authoring scope check.
- Body: `title` string required max 150. `contentBody` string max 200000. `objectives` string max 4000. `orderIndex` int required >= 1. `status` enum `CONTENT_STATUSES`, optional (default `Draft`).
- Response 201: `{ "lesson": {...} }` with `resources: []`.

### PATCH /api/v1/lessons/:id
- Roles: Fac (admin does not author). Authoring scope check.
- Body (all optional): `orderIndex` int >= 1, `status` enum `CONTENT_STATUSES`. Other fields (title, contentBody, objectives) UNVERIFIED: the field list between `loadLesson` and the `UPDATE` statement was not read.
- Response 200: `{ "lesson": { ...lessonDto, contentBody, resources } }`.

### POST /api/v1/lessons/:id/resources
- Roles: Fac (admin does not author). Authoring scope check.
- Body: `resourceType` enum `Image|Video|Link` required. `title` string required max 150. `url` string required max 500, must match `^https?://`. `orderIndex` int required >= 1.
- Response 201: `{ "resource": {...} }`.
- Errors: 400 `Validation failed` (`url` must start with http:// or https://).

### PATCH, DELETE /api/v1/lessons/:id/resources/:resourceId
- Roles and scope as for POST. A resource that is not on that lesson returns 404 `Resource not found`.
- PATCH body (all optional): `resourceType`, `title`, `url`, same rules as POST. Response 200 `{ "resource": {...} }`.
- DELETE response 204. The row is removed; this is not reversible.

## Assessment (`backend/src/assessment/`)

`assessment/index.js` composes `activities.js`, `submissions.js`, and `review.js` and is mounted under `requireAuth` at `/api/v1`. Authoring is restricted to Faculty assigned to the subject. Admin is read-only for authoring and grading (403 `Only faculty can author activities`, 403 `Only faculty can grade submissions`).

### GET /api/v1/topics/:topicId/activities
- Roles: scoped read. Students see only Published activities. Admin behaviour UNVERIFIED (not read).
- Response 200: `{ "activities": [ {...} ] }`. Projection is `activityBase` (see `assessment/project.js`).

### POST /api/v1/topics/:topicId/activities
- Roles: Fac assigned to subject. Admin 403 `Only faculty can author activities`. Students 403.
- Body: `activityType` enum (includes Quiz, Coding, SQL, Assignment, Practice). `title` string required max 150. `instructions` string required. `isGraded` bool required. `starterCode`, `hints` string optional. `timeLimitMs` int 1..MAX_TIME_LIMIT_MS. `maxScore` required when graded. Exact full field list and the `MAX_TEXT` value UNVERIFIED.
- Response 201: `{ "activity": {...} }`, created as `Draft`.

### GET /api/v1/activities/:id
- Roles: scoped read (`assertCanReadActivity`). Response projection differs for students and faculty. Exact field shape UNVERIFIED.
- Response 200: `{ "activity": {...} }`.
- Errors: 404 `Activity not found`.

### PATCH /api/v1/activities/:id
- Roles: Fac assigned to subject.
- Body (all optional, at least one required): `title`, `instructions`, `maxScore`, `starterCode`, `hints`, `timeLimitMs`.
- Response 200: `{ "activity": {...} }`.
- Errors: 400 `No editable fields supplied`. 409 `Activity is locked: only Draft activities can be edited`. 409 `Activity is locked: it already has submissions`.

### POST /api/v1/activities/:id/status
- Roles: Fac assigned to subject.
- Body: `status` enum `Draft|Published|Archived`, required.
- Transitions: Draft to Published or Archived. Published to Draft (only while it has no submissions or saved drafts, else 409) or Archived. Any other change: 409 `Cannot change status from X to Y`.
- Publish checks: Quiz needs questions with points summing to MaxScore. Coding needs test cases and a C/C++ subject. SQL needs a SQL spec and sandbox. Failures return 400 `Cannot publish: ...`. A missing SQL sandbox returns 503 `SQL sandbox unavailable; cannot validate the setup script`.
- Response 200: `{ "activity": {...} }`.

### PUT /api/v1/activities/:id/questions
- Roles: Fac assigned to subject. Quiz activities only.
- Body: `{ "questions": [...] }`, a non-empty array of questions. Each has `questionText` string required max 2000, `explanation` string max 2000, `points`, and `options` (2..MAX_OPTIONS). Each option has `optionText` string required max 1000 and `isCorrect` bool required. Exactly one option is correct per question.
- Response 200: `{ "questions": [...] }`.
- Errors: 400 `Validation failed`.

### PUT /api/v1/activities/:id/test-cases
- Roles: Fac assigned to subject. Coding activities only.
- Body: `{ "testCases": [ { inputData (max 10000), expectedOutput (required, max 10000) } ] }`, non-empty, at most MAX_TEST_CASES.
- Response 200: `{ "testCases": [...] }`.
- Exact MAX_TEST_CASES value UNVERIFIED.

### PUT /api/v1/activities/:id/sql-spec
- Roles: Fac assigned to subject. SQL activities only.
- Body: `setupScript` string required, max MAX_TEXT. `expectedResult` parsed by `parseExpectedResult` (`columns` non-empty array of unique names, `rows` at most `config.practice.maxRows`, each row one scalar per column, `orderMatters` boolean).
- Response 200: `{ "sqlSpec": {...} }`.
- Errors: 400 `Validation failed` with `{ setupScript: "statement not allowed: <stmt>" }`.

### GET /api/v1/activities/:id/draft
- Roles: Student only (`studentActivity`). Activity must be readable by the student.
- Response 200: `{ "content": string | null }`.

### PUT /api/v1/activities/:id/draft
- Roles: Student only.
- Body: `content` string required, max 64 KB. Activity type must be one of Coding, SQL, Assignment, Practice.
- Response 200: `{ "saved": true }`.
- Errors: 400 `Drafts are not supported for this activity type`.

### POST /api/v1/activities/:id/submissions
- Roles: Student only. Mounted behind `submitLimit` (`app.js` line 48).
- Body by type: Quiz `{ "answers": [ { questionId int, optionId int } ] }` (every question answered once). Coding `{ "source": string }`. SQL `{ "sql": string }`. Assignment `{ "content": string }`, non-blank, max 1 MB (bodies over 1 MB: 413 `Request body too large`). Wrong-type fields (for example `source` on an Assignment) give 400. Practice is not graded (400).
- Grading: Quiz, Coding, SQL are graded by `runGrading`. Grader failure returns 503 `Grading is temporarily unavailable`. Assignment is stored `Submitted` with `score` null until faculty grade it (PATCH /submissions/:id/grade); repeat submits create attempts 2, 3, ... (no attempt cap). Practice is rejected with 400.
- Concurrency: a deadlock is retried twice. Errors: 409 `Another attempt was recorded at the same time, please retry`. 409 `Another attempt is in progress, please retry`.
- Response 201: student projection: `submissionId`, `activityId`, `attemptNo`, `status`, `score`, `feedback`, `submittedContent`, `submittedAt`, `gradedAt`. Plus `passed` and `total` when `total > 0`, and `compileError` and `timedOut` for graded types.

### GET /api/v1/activities/:id/submissions/mine
- Roles: Student only.
- Response 200: array of student submission rows ordered by `AttemptNo`.

### GET /api/v1/submissions/:id
- Roles: Student (own only), Fac (assigned), Admin.
- Response 200: student projection for students, faculty projection otherwise.
- Errors: 404 `Submission not found` (also returned to students for another student's submission, to avoid leaking existence).

### POST /api/v1/activities/:id/events
- Roles: Student only.
- Body: `eventType` enum `['TabSwitch']`, required.
- Response 201: `{ "recorded": true }`. Response 204 when a TabSwitch was already recorded in the last 5 seconds (no body).

### GET /api/v1/activities/:id/submissions (review.js)
- Roles: Fac (assigned), Admin. Students get 403 `Students cannot list submissions`.
- Query: `status` (`Submitted|Graded|pending`; `pending` is an alias of `Submitted`, i.e. ungraded manual-grade items), `limit` int 1..100 default 50, `offset` int 0..1000000 default 0, `studentId` int.
- Response 200: array of faculty submission rows.

### GET /api/v1/grading-queue (review.js)
- Roles: Fac (only submissions whose student batch + activity subject the faculty is assigned to), Admin (all). Students 403 `Students cannot view the grading queue`. Faculty with no assignments get `[]`.
- Query: `limit` int 1..100 default 50, `offset` int 0..1000000 default 0. Returns only `Status = Submitted`, oldest first (`SubmittedAt`, `SubmissionId`).
- Response 200: array of faculty submission rows plus `activityTitle`, `activityType`, `maxScore` (number or null), `subjectId`, `studentName`. Row base fields: `submissionId, activityId, attemptNo, status, score, feedback, submittedContent, submittedAt, gradedAt, studentId, gradedBy`.

### PATCH /api/v1/submissions/:id/grade
- Roles: Fac (assigned). Admin 403 `Only faculty can grade submissions`.
- Body: `score` number, required, 0..MaxScore. `feedback` string, optional, max 8000 chars.
- Response 200: faculty projection with `Status` `Graded`.
- Errors: 400 `score must be a number between 0 and <MaxScore>`. 400 `feedback must be a string of at most 8000 characters`.

### GET /api/v1/submissions/:id/results
- Roles: Fac (assigned), Admin. Students get 403 `Students cannot read per-case results`.
- Response 200: array of `{ testCaseId, passed, actualOutput, executionTimeMs }` ordered by test case OrderIndex.

## Practice execution (`backend/src/practice/routes.js`)

Mounted under `requireAuth` + `requireRole('Student','Faculty')` + `executeLimit`.

### GET /api/v1/execute/status
- Roles: Student, Faculty.
- Response 200: `{ "code": boolean, "sql": boolean }`. Reports whether the code runner and SQL sandbox are configured.

### POST /api/v1/execute/code
- Roles: Student, Faculty.
- Optional `lessonId` or `activityId` (positive integer, one only): a student run is recorded as a `PracticeRun` event (FR5.1). An id the student cannot read records nothing.
- Body: `language` enum `c|cpp` required. `source` string required max 65536. `stdin` string max 16384.
- Response 200: result of `runCode` (`stdout`, `stderr`, `exitCode`, `timedOut`, compile result). Exact shape UNVERIFIED (`practice/code.js` read only partially).
- Forwards to an external Piston-compatible runner. Nothing is executed in this process.

### POST /api/v1/execute/sql
- Roles: Student, Faculty.
- Body: `sql` string required max 16384. `setupScript` string max 65536. Optional `lessonId` or `activityId`, as above.
- Response 200: result of `runSql`. Exact shape UNVERIFIED (`practice/sql.js` read only partially).

## AI tutor (`backend/src/ai/sessions.js`)

Mounted under `requireAuth` + `aiSessionLimit`.

### POST /api/v1/ai/sessions
- Roles: Student; Faculty to preview a lesson of a subject they teach (drafts included, no telemetry).
- Body: `lessonId` int >= 1, optional. If given, the lesson must be Published and allocated to the student's batch.
- Response 201: `{ "sessionId", "wsPath", "expiresAt", "available", "context" }`. `wsPath` is `<WS_PATH>?session=<sessionId>`. `available` is `Boolean(config.ai.apiKey)`. `context` is `{ lessonId, lessonTitle }` or `null`.
- Errors: 404 `Lesson not found`. 429 `Too many pending AI sessions, try again shortly` (max 5 pending per user, 1000 total).
- No `LearningActivity` row is written here. The relay writes one `AIQuery` row per forwarded user turn (no content, lesson context from the session).
- The WebSocket upgrade handler itself (not an HTTP route) is documented in [ai-session-protocol.md](ai-session-protocol.md).

## Analytics (`backend/src/analytics/routes.js`)

Mounted at `/api/v1` next to the assessment router. Rule semantics: [ADR 0006](../adr/0006-module5-rule-definitions.md). No schema change; data comes from `Submissions`, `LearningActivity`, `StudentProgress`, `Recommendations`.

### GET /api/v1/progress/me
- Roles: Student only (others 403 `Requires role: Student`).
- Response 200: array ordered by subject then topic order: `[ { "topicId", "topicTitle", "subjectId", "aggregateScorePct" (0..100, 2 dp), "lastUpdatedAt" } ]`. `[]` when nothing is graded. `StudentProgress` is recomputed after each graded submission.

### GET /api/v1/recommendations/me
- Roles: Student only. Own rows only.
- Side effect: re-evaluates the rules for the caller first (so inactivity can fire); repeat reads do not duplicate (same rule and topic within 7 days is skipped).
- Response 200: newest first, at most 20: `[ { "recommendationId", "topicId", "topicTitle", "activityId" (null except FOCUS_LOSS), "ruleCode" ("LOW_SCORE"|"INACTIVE"|"FOCUS_LOSS"), "reason", "createdAt" } ]`. `[]` when none.
- Only the newest row per rule and topic. LOW_SCORE is hidden once the topic score recovers, INACTIVE once there is newer activity, FOCUS_LOSS after `ANALYTICS_DEDUPE_DAYS` (7). TabSwitch events are counted over the same window.

### GET /api/v1/analytics/platform
- Roles: Administrator only.
- 200: `{ users: [{ role, active, total }], batches: [{ batchId, name, academicYear, status, students, submissions }], last7Days: { lessonViews, submissions, tutorQuestions, tabSwitches }, health: { database, codeRunner, tutorConfigured } }`. Counts only. `tutorConfigured` means a Gemini key is set, not that Gemini is reachable.

### GET /api/v1/analytics/batches/:id/topics
- Roles: Faculty (assigned to at least one subject in that batch), Administrator. Students 403.
- Faculty see only topics of subjects they are assigned to in this batch; Administrator sees every subject allocated to the batch.
- Response 200: `[ { "topicId", "topicTitle", "subjectId", "subjectTitle", "avgScorePct" (mean of students' progress, null if none), "submissionCount" (all attempts by the batch's students) } ]` for Published topics.
- Errors: 404 `Batch not found` (unknown batch, batch with no allocation, or faculty not assigned in it).

### GET /api/v1/analytics/batches/:id/students
- Roles and access: same as `/analytics/batches/:id/topics`.
- 200: `[{ studentId, name, avgScorePct | null, submissionCount }]` for active students of the batch, over the caller's published topics.

### GET /api/v1/analytics/batches/:id/alerts
- Roles and access: same as `/analytics/batches/:id/topics` (assigned Faculty, Administrator; Students 403; 404 `Batch not found`).
- Read-only: evaluates R1 LOW_SCORE, R2 INACTIVE, R3 FOCUS_LOSS (ADR 0006) for each active student in the batch, without dedupe and without writing rows.
- Response 200: `[ { "studentId", "studentName", "rule" ("LOW_SCORE"|"INACTIVE"|"FOCUS_LOSS"), "detail" } ]`, ordered by student name. `[]` when nobody is flagged.

## Not mounted / not implemented

- `POST /api/v1/activities/:id/submissions` is mounted (see above); Assignment text submission (#62) is covered by `backend/test/submissions.test.js`.
- No other routes exist in the mounted routers beyond those listed.

## Checklist: mounted router files

| Router file | Mounted in app.js | Endpoints documented |
|---|---|---|
| `backend/src/auth/routes.js` (authRouter) | `/api/v1/auth` | login, logout, me |
| `backend/src/routes/users.js` (usersRouter) | `/api/v1/users` | GET, POST /, PATCH /:id |
| `backend/src/routes/batches.js` (batchesRouter) | `/api/v1/batches` | GET, POST, PATCH /:id |
| `backend/src/routes/assignments.js` (assignmentsRouter) | `/api/v1/assignments` | GET, POST, PATCH /:id, DELETE /:id |
| `backend/src/routes/content.js` (contentRouter) | `/api/v1` | subjects, topics, lessons, resources |
| `backend/src/assessment/index.js` (assessmentRouter) | `/api/v1` | composes the three files below |
| `backend/src/assessment/activities.js` (activitiesRouter) | via assessmentRouter | 8 routes |
| `backend/src/assessment/submissions.js` (submissionsRouter) | via assessmentRouter | 6 routes |
| `backend/src/assessment/review.js` (reviewRouter) | via assessmentRouter | 4 routes |
| `backend/src/analytics/routes.js` (analyticsRouter) | `/api/v1` | 3 routes |
| `backend/src/ai/sessions.js` (aiRouter) | `/api/v1/ai` | POST /sessions |
| `backend/src/practice/routes.js` (executeRouter) | `/api/v1/execute` | status, code, sql |

Shared middleware used by these routes but not routers: `backend/src/auth/middleware.js` (requireAuth, requireRole), `backend/src/rateLimit.js`.

## Endpoint count

47 method and path pairs (counting `POST /api/v1/activities/:id/submissions` once).

## UNVERIFIED items

1. `PATCH /api/v1/lessons/:id` body fields other than `orderIndex` and `status`.
2. `GET /api/v1/topics/:topicId/activities` Admin behaviour.
3. `POST /api/v1/topics/:topicId/activities` full field list and `MAX_TEXT` value.
4. `GET /api/v1/activities/:id` exact response projection.
5. `PUT /api/v1/activities/:id/test-cases` `MAX_TEST_CASES` value.
6. `POST /api/v1/execute/code` response shape.
7. `POST /api/v1/execute/sql` response shape.
8. 429 response body text for rate limits.

UNVERIFIED count: 8.
