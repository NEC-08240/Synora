# Codex handoff

Read `AGENTS.md` first. This file is the project snapshot as of 2026-11-30 (Claude hands over on 18 Dec 2026). Re-check live state with `gh issue list` and `gh pr list`; they win over this file.

## Project state
Synora is a five-module V1 learning platform (README): (1) interactive learning and conversational AI, (2) practical learning and simulation, (3) assessment and assignment, (4) faculty and course management, (5) learning analytics and rule-based recommendations. Stack: React 19 + Vite frontend, Express 5 + `mssql` backend with `ws`, SQL Server. Per-module status is being added by PR #89 (module status table and weekly log, issue #54); read it once merged. The older narrative is `docs/archive/project-history/november-report.md`.

Open PRs when written: #93 (this file, AGENTS.md), #92 role guard matrix (#60), #90 demo seed (#48), #89 module status, #38 team onboarding, #37 grey theme. Do not duplicate work already in these.

## Open work by phase (issues are labelled `week-N`, `area:*`, `owner:<name>`)
- Week 1: #51 Piston test C, #52 Piston test C++/compile error, #53 SCR-04 route and activity list, #48 demo seed (PR #90), #54 module status (PR #89).
- Week 2: #55 Piston limits test, #56 live SQL sandbox test, #57 SCR-04 quiz take, #58 SCR-04 coding/SQL view, #59 SCR-04 result view, #60 role guard matrix (PR #92), #61 query plan review, #62 assignment submission path, #63 API reference doc.
- Week 3: #64 SCR-05 authoring, #65 quiz editor, #66 test-case and SQL spec editor, #67 publish/archive, #68 grading queue filter (backend), #69 SCR-06 grading screen, #70 LessonViewed telemetry, #71 AIQuery telemetry, #72 TabSwitch emitter.
- Week 4: #73 StudentProgress recompute, #74 rule R1 low score, #75 rules R2/R3, #76 recommendations endpoint, #77 faculty analytics endpoint, #78 progress on Hub, #79 faculty analytics view, #80 faculty batch scoping fix.
- Week 5: #81 end-to-end assessment run on test box, #82 RBAC tests for new endpoints, #83 frontend tests SCR-04/05/06, #84 user manual, #85 architecture and ADR docs, #86 load check on 2 GB.
- Unphased: #91 (below), grey theme #41-#46 (SCR-01..07 polish and real-backend check), governance/chore/docs questions #9-#16 (#10 Agent Bridge decision, #12 approvals, #14 CLAUDE.md, covered by PR #93).
- Issues carry a human `owner:` label for the team; the owner decides who works what. `ai-task` marks issues meant for an agent (#62, #70, #71, #73, #85).

## Known gaps
- #91: not-yours subject/lesson/activity/submission returns 403 for students and unassigned faculty, only `GET /submissions/:id` returns 404; decide 404 vs 403 and apply in one place per module (needs owner decision; see `docs/technical/rbac-matrix.md` once #92 merges).
- Gemini live: default `GEMINI_MODEL` is `gemini-3.1-flash-live-preview` (`backend/src/config.js`, `backend/.env.example`), a preview model that may change or be withdrawn. Last fix: AUDIO modality with output transcription (#88). Protocol: `docs/technical/ai-session-protocol.md`.
- Local test DB: backend tests need a SQL Server instance and a `SynoraT_*` scratch DB plus `.env.test` (setup in `backend/README.md`, "Tests"). Tests rewrite demo user password hashes, so seed fresh before `npm run smoke` in `frontend/`. SQL sandbox tests skip unless a sandbox DB is configured (`REQUIRE_SANDBOX_TESTS=1` makes skips fail). Piston live tests need a runner (`EXECUTOR_URL`).

## Conventions
Branch `feature|fix|docs|prototype|chore/<name>` off `main`; conventional commits; one issue per PR with `Closes #<n>`; SQL parameterised; RBAC server-side; tests required in `frontend/` and `backend/`, not for docs/config. See `CONTRIBUTING.md`.

## Needs the owner
Merges (owner squash-merges, `docs/github/pr-review-and-merge.md`), deployments and server access, secrets and credentials (including `GEMINI_API_KEY`, `JWT_SECRET`), AWS and the test/production instances, rulesets and branch protection, schema or architecture changes, Agent Bridge (#10), 404-vs-403 policy (#91), and priority calls on unlabelled issues. Deploy details are intentionally not in the repo.
