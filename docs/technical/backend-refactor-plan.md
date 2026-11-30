# Backend refactor plan (step 1)

Audit of `backend/src` at origin/main 66fddff. Every refactor must be behaviour-preserving (same status codes, bodies, SQL semantics). Baseline: `npm test` 198/198 pass.
Do not touch `backend/scripts/seed.js`, `backend/test/role-matrix.test.js`, `backend/src/assessment/review.js` while PRs #90 and #92 are open.

| # | Refactor | Files | Risk | Guarding tests |
|---|----------|-------|------|----------------|
| 1 | Use the `http.js` error helpers instead of raw `new HttpError(404/503, ...)`; add `serviceUnavailable`. **Done in this PR.** | `http.js`, `assessment/{activities,submissions}.js`, `assessment/graders/{code,sql}.js`, `practice/{code,sql}.js` | Very low | `submissions`, `graders-*`, `practice` tests |
| 2 | Same for the 500/502 `HttpError`s (`internalError`, `badGateway`) and the one in `assessment/review.js` (after #92 merges). | `assessment/graders/*`, `practice/code.js`, `assessment/review.js` | Very low | graders tests, role-matrix |
| 3 | **Done in step 2 (stacked PR).** Share the Administrator/Faculty/Student role-name literals (`'Administrator'` compared inline in `routes/content.js` x2, `assessment/access.js`, `routes/users.js` ROLES) via one `auth/roles.js` constant. | `routes/content.js`, `assessment/access.js`, `routes/users.js`, `auth/middleware.js` | Low | role-matrix, content, access tests |
| 4 | **Done in step 2.** Dedupe the "admin passes, else faculty assigned" ownership check: `assertAssignedToSubject` in `routes/content.js` is imported by `assessment/access.js`; move to `auth/access.js` so assessment no longer depends on a router module. | `routes/content.js`, `assessment/access.js` | Low-medium (import cycle shape) | role-matrix, content, assessment access tests |
| 5 | Extract the repeated `SELECT ... ; INSERT ... OUTPUT; re-SELECT; toDto` and `COALESCE(@x, x)` patch pattern in `routes/{users,batches,assignments}.js` into a small helper. | `routes/users.js`, `batches.js`, `assignments.js` | Medium (SQL text) | users/batches/assignments route tests |
| 6 | Split `practice/sql.js` (435 lines): limits/forbidden-statement scan vs. runner. | `practice/sql.js` | Medium | sandbox tests (need sandbox DB) |
| 7 | Split `assessment/activities.js` (337 lines): validation vs. handlers. | `assessment/activities.js` | Medium | activities tests |
| 8 | Dead-code sweep (unused exports/imports) with oxlint after 1-7. | various | Low | full suite |
| 9 | Tutor provider seam: move Gemini-specific code in `backend/src/ai/relay.js` behind a small provider interface (send student message -> streamed text deltas + turn-complete) selected by `TUTOR_PROVIDER=gemini\|cipher` env, default `gemini`; client protocol unchanged. Needed because the owner's CIPHER project may become a fallback if Gemini credit runs out. **Blocked until the CIPHER interface is known.** | `ai/relay.js`, `config.js` | Medium | relay tests |

Notes: no function >50 lines surfaced as risky in routes; parameterised SQL is used everywhere reviewed; `routes/users.js` PATCH is the longest handler (~30 lines).
