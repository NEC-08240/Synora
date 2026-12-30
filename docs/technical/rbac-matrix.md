# RBAC matrix

Enforced by `backend/test/role-matrix.test.js` (issue #60). One row per guard type, five actors:
Student (in an allocated batch), Faculty (assigned), Other (faculty with no assignment), Admin, Anonymous.
`400` on a write route means the actor passed the guard and stopped at body validation (the test sends an empty body, so nothing is mutated).

| Route | Student | Faculty | Other | Admin | Anon |
|---|---|---|---|---|---|
| GET /subjects/:id/topics, GET /lessons/:id, GET /activities/:id, GET /submissions/:id | 200 | 200 | 404 | 200 | 401 |
| GET /lessons/last (student only) | 200 | 403 | 403 | 403 | 401 |
| GET missing /lessons, /activities, /submissions | 404 | 404 | 404 | 404 | 401 |
| POST /subjects, PATCH /subjects/:id | 403 | 403 | 403 | 400 | 401 |
| POST /subjects/:id/topics (admin does not author) | 403 | 400 | 404 | 403 | 401 |
| PATCH /lessons/:id (admin does not author) | 403 | 200 | 404 | 403 | 401 |
| POST /topics/:id/activities, PATCH /activities/:id (D1: admin read-only) | 403 | 400 | 404 | 403 | 401 |
| PATCH /submissions/:id/grade | 403 | 400 | 404 | 403 | 401 |
| GET /activities/:id/submissions, GET /submissions/:id/results | 403 | 200 | 404 | 200 | 401 |
| GET /grading-queue (other faculty: 200, empty list) | 403 | 200 | 200 | 200 | 401 |
| GET /activities/:id/submissions/mine | 200 | 403 | 403 | 403 | 401 |
| POST /ai/sessions (faculty may preview the tutor) | 201 | 201 | 201 | 403 | 401 |
| GET /progress/me, GET /recommendations/me | 200 | 403 | 403 | 403 | 401 |
| GET /analytics/batches/:id/topics, /students and /alerts (Other = unassigned faculty, 404) | 403 | 200 | 404 | 200 | 401 |
| GET /analytics/platform | 403 | 403 | 403 | 200 | 401 |
| POST /lessons/:id/events, POST /activities/:id/events (student only; 400 = passed the guard, empty body) | 400 | 403 | 403 | 403 | 401 |
| GET /users | 403 | 403 | 403 | 200 | 401 |
| POST /assignments | 403 | 403 | 403 | 400 | 401 |
| PATCH /assignments/:id | 403 | 403 | 403 | 400 | 401 |

## Gaps against the issue

Missing and not-yours return the same 404 and the same body (#91), so ids cannot be probed. Role refusals stay 403, and so does authoring in a subject that the faculty can read but shares with other faculty.

Fixed in this PR: `GET /activities/:id/submissions` returned 200 with an empty list to unassigned faculty; it now returns 404.

Not covered: `/practice/execute/*`, topics list/patch, resources, draft, quiz/test-case PUT routes (same guards as the rows above).
