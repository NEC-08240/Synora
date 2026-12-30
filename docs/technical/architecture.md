# Architecture

Describes the system as it exists in the repository today. Anything not built yet is marked **PLANNED** and points to its GitHub issue. Decisions and their reasons are in [docs/adr/](../adr/README.md). Data model: [docs/database/database-design.md](../database/database-design.md). HTTP contract: [api-spec.md](api-spec.md).

## 1. Components

| Component | Where | Role |
|---|---|---|
| React frontend | `frontend/` (React 19, Vite, Tailwind) | Login, Hub, lesson workspace, tutor panel, practice panel, Manage screens. Calls the API with `fetch`, talks to the AI relay over a WebSocket. |
| Express backend | `backend/` (Node 22+, Express 5, `ws`, `mssql`) | REST API under `/api/v1`, auth, RBAC, assessment grading, practice proxy, Gemini live relay. Single process (`backend/src/server.js`). |
| SQL Server | `database/schema.sql` | Application database (`dbo` schema). Access only through `backend/src/db.js` (`mssql`). |
| Piston runner | External, Piston-compatible HTTP API | Compiles and runs student C and C++ (`backend/src/practice/code.js`). Not built in-house. |
| SQL sandbox | Separate SQL Server database, low-privilege login (`database/sandbox_setup.sql`) | Runs student SQL (`backend/src/practice/sql.js`). Never the application database. |
| Gemini live relay | `backend/src/ai/relay.js`, `backend/src/ai/sessions.js` | Authenticated WebSocket bridge from the browser to the Gemini Live API. The API key stays on the server. |

Frontend and backend are separate processes. In development, Vite proxies `/api` (including WebSocket upgrades) to the backend (`frontend/vite.config.js`).

## 2. Backend layout

- `app.js`: builds the Express app. Mounts routers, per-route rate limits, CORS allow-list for `CORS_ORIGINS`, 404 and error handlers.
- `auth/`: login, JWT cookie, lockout, `requireAuth`, `requireRole`, role constants (`auth/roles.js`), subject-visibility checks (`auth/access.js`).
- `routes/`: users, batches, assignments, content (subjects, topics, lessons, resources).
- `assessment/`: activities, submissions, review, grading (`grader.js` with `graders/quiz.js`, `code.js`, `sql.js`), project tasks.
- `practice/`: `/execute/status`, `/execute/code`, `/execute/sql`.
- `ai/`: `POST /ai/sessions` and the WebSocket relay.
- `config.js`: all environment-driven settings.

## 3. Request flow (HTTP)

1. Browser sends the request with the `synora_token` cookie (`httpOnly`, `sameSite: lax`).
2. `app.js` applies CORS for allowed origins, then the body parser (1 MB limit) and cookie parser.
3. Per-route rate limit, then `requireAuth` (verifies the JWT, loads the user).
4. `requireRole(...)` and, for content, `assertCanReadSubject` (batch allocation or faculty assignment).
5. Route handler validates input (`backend/src/validate.js`) and calls `query` / `queryOne` (`db.js`).
6. Errors go through `http.js` `HttpError`; unknown routes return `404 { error: 'Route not found' }`.

Rate limits per minute, from `config.js` defaults: code and SQL execute 30 (per user), AI session creation 10 (per user), login 300 (per IP), assessment submit 10 (per user). Each is overridable by an env var.

## 4. Practice execution flow

- **C/C++:** `POST /api/v1/execute/code` (Student or Faculty) forwards to `{EXECUTOR_URL}/api/v2/execute` with compile timeout 10 s and run timeout 3 s. Output is clipped at 64 KB per stream. Runner not configured returns 503.
- **SQL:** `POST /api/v1/execute/sql` runs inside the sandbox database in one transaction that is rolled back. A leak detector removes any leftover sandbox object. Runs are serial by default, with a 30 s queue wait before 429. SQL errors return 200 with `error` set, as student feedback.

## 5. Assessment flow (HTTP)

Student opens an activity, optionally posts `TabSwitch` events, then submits (`assessment/submissions.js`). Quiz, Coding and SQL types are graded on submit (`GRADED_TYPES`). Assignment submissions wait for faculty grading (`PATCH /submissions/:id/grade`). Practice is not graded. Grading concurrency and queue size are capped by `ASSESSMENT_GRADE_CONCURRENCY` (default 4) and `ASSESSMENT_QUEUE_MAX` (default 50).

## 6. Websocket flow (AI tutor)

1. Student, or Faculty previewing calls `POST /api/v1/ai/sessions` with optional `lessonId`. The server checks the lesson is published and visible to the student's batch, stores a single-use session in memory (5 minute TTL, max 5 pending per user). The relay later writes one content-free `AIQuery` row per forwarded user turn.
2. Response returns `wsPath` = `/api/v1/ai/ws?session=<uuid>`.
3. Browser opens the WebSocket on the same host. `relay.js` `upgrade` handler:
   - rejects paths other than `/api/v1/ai/ws` and foreign `Origin` values (403);
   - authenticates the cookie, requires role Student (401 otherwise);
   - caps 2 open sockets per user (429);
   - takes the session (`takeSession`, single use, owner only).
4. The relay opens an upstream WebSocket to the Gemini Live endpoint with the server-side API key and sends the setup message with `models/${GEMINI_MODEL}` and the system instruction built from the student name and lesson.
5. Messages from the browser: max payload 32 KB, text max 4000 characters, optional editor context max 4000 characters (typed turns only), max 30 messages per minute per connection. Upstream model text is streamed to the browser as `{ type: 'text', delta }`. Audio parts are dropped; the output transcript is the text.
6. Idle close after 10 minutes. Gemini close codes other than 1000 are surfaced to the UI so it can fall back.

The transcript is not stored (locked decision 10 in the database design).

## 7. Auth and RBAC summary

- Roles (`dbo.Roles`, constants in `backend/src/auth/roles.js`): Administrator, Faculty, Student.
- Login: bcrypt password hash, JWT (8 h TTL) in an `httpOnly` cookie named `synora_token`. Logout clears the cookie.
- Lockout (`auth/lockout.js`): 5 failures per email+IP pair, 20 per email, 200 per IP, 15-minute lock.
- Students see only published content for batches they are allocated to. Faculty see only subjects they are assigned to. Administrators manage users, batches and assignments; they are read-only for activity authoring (decision D1 in `docs/technical/rbac-matrix.md`).
- Full route-by-role matrix: [rbac-matrix.md](rbac-matrix.md).

## 8. Deployment shape

Generic description; no hosts, addresses or credentials are recorded here.

- Node.js backend process behind a reverse proxy or direct, configured by environment variables (`backend/.env.example` lists the names; real values are never committed).
- SQL Server instance with two databases: the application database and a separate sandbox database with its own low-privilege login.
- Piston-compatible runner reachable from the backend over HTTP, typically run in Docker with toolchains installed once.
- Frontend built with Vite; the repository does not define how the build is hosted. Allowed browser origins are set with `CORS_ORIGINS`.
- Outbound HTTPS and WSS from the backend to the Gemini Live endpoint, using `GEMINI_API_KEY` (optional; without it the tutor reports itself unavailable).
- Local and CI test runs use disposable databases whose names start with `SynoraT` (enforced by the test scripts).

## 9. Telemetry

### Current (in code)

Table `dbo.LearningActivity` (`database/schema.sql`) holds event rows with no content. Allowed `EventType` values: `LessonViewed`, `ActivitySubmitted`, `AIQuery`, `TabSwitch`, `PracticeRun`.

| Event | Written by | Status |
|---|---|---|
| `LessonViewed` | `GET /lessons/:id` for students (`routes/content.js`) | Built on backend |
| `PracticeRun` | `POST /execute/code` and `/execute/sql` for students, when the request names a lesson or activity they can read; no code or output stored (`practice/record.js`) | Built |
| `AIQuery` | each forwarded user turn (`ai/relay.js`) | Built on backend |
| `ActivitySubmitted` | Submission write (`assessment/submissions.js`) | Built on backend |
| `TabSwitch` | `POST /activities/:id/events`, one row per 60 s window per student and activity (`submissions.js`) | Backend endpoint built. No frontend caller found in `frontend/src` |

### PLANNED

- Frontend `TabSwitch` emitter: issue #72. Only the endpoint exists today.
- `AIQuery` is per tutor turn (issue #71); tests in `backend/test/ai.test.js`.
- `LessonViewed` acceptance and tests: issue #70 (the backend write exists).
- Non-punitive use only: tab-switch data is audit-only (locked decision 9).

## 10. Rules engine and recommendations

Built (backend only; Hub and Manage views #78, #79 and batch scoping #80 are not). Rule definitions and thresholds: [ADR 0006](../adr/0006-module5-rule-definitions.md).

- `backend/src/analytics/rules.js`: pure functions (`aggregateScorePct`, `evaluateRules`) for progress, R1 `LOW_SCORE`, R2 `INACTIVE`, R3 `FOCUS_LOSS` and dedupe. No database or clock.
- `backend/src/analytics/service.js`: `refreshStudent` upserts `dbo.StudentProgress` and inserts `dbo.Recommendations`. Runs after every graded submission (auto or faculty grade, best effort) and on `GET /recommendations/me`.
- `backend/src/analytics/routes.js`: `GET /progress/me`, `GET /recommendations/me`, `GET /analytics/batches/:id/topics`. See [api.md](api.md).
- Thresholds: `config.analytics` (env `ANALYTICS_*`).

Rule-based, not ML. See [ADR 0002](../adr/0002-rule-based-recommendations.md).

## 11. Known limits

- Session store for AI sessions and the lockout store are in-memory, per process. Multiple backend instances would need shared storage (not decided).
- Grading queue and rate limits are per process.
