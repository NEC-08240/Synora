# Synora agent instructions

Canonical instructions for AI coding agents (OpenAI Codex, Claude Code). `CLAUDE.md` points here.

## Stack
- Frontend: React 19, Vite, Tailwind, `frontend/`. Backend: Node.js 22+, Express 5, `mssql`, `ws`, `backend/`.
- Database: Microsoft SQL Server, schema in `database/` (`schema.sql`, `validate_schema.sql`, `sandbox_setup.sql`).
- Docs: `docs/` (API contract `docs/technical/api-spec.md`, practice sandbox `docs/technical/practice-execution.md`).

## Commands (verified against package.json and `.github/workflows/ci.yml`)
- Frontend (`cd frontend`): `npm ci`, `npm run lint`, `npm test`, `npm run build`, `npm run dev`. `npm run smoke` is a browser smoke test, not part of CI.
- Backend (`cd backend`): `npm ci`, `npm test`, `npm run test:ci`, `npm run dev`. `npm test` needs a disposable `SynoraT*` database and `.env.test` (setup: `backend/README.md`, "Tests").
- CI runs two jobs on every PR: frontend (lint, test, build) and backend (disposable SQL Server container, seed, `npm test`). Both must be green.
- Docs-only, config and setup changes need no new tests. Tests are required for code in `frontend/` and `backend/`; run the relevant suite before opening a PR.

## Branch and PR flow
- One issue per PR. Branch `feature|fix|docs|prototype|chore/<name>` off `main` (see `CONTRIBUTING.md`).
- Conventional commits (`feat:`, `fix:`, `docs:`, `chore:` ...). PR body contains `Closes #<n>`.
- Never push to `main`. Never merge: the owner reviews and squash-merges (`docs/github/pr-review-and-merge.md`).
- Use an isolated git worktree for delegated work and keep scope bounded to the issue.

## Rules that matter
- No secrets, tokens, passwords, server IPs, hostnames or key paths in the repo, issues or PRs. Keep `.env*` untracked.
- Never touch a real database. Tests and `seed:test` refuse any `DB_NAME` not starting with `SynoraT`; do not weaken that guard.
- `backend/scripts/seed.js` refuses `NODE_ENV=production` and requires `ALLOW_SEED=1`; run it only against a disposable database.
- SQL is parameterised; never build queries by string concatenation with user input.
- RBAC (Administrator, Faculty, Student) is enforced server-side; the UI hiding something is not access control.
- Do not change permission, credential or CI-secret settings as a side effect of another task.

## Escalate to the owner before acting
Architecture, security boundaries, database design or schema changes, scope changes, rulesets or branch protection, credentials, Agent Bridge, and AWS or any deployment.

## Deployment
Deploy and server details are not in this repo on purpose. Ask the owner. Historical notes only: `docs/archive/agent-bridge/`.

## Picking up an issue cold
1. `gh issue view <n>`; read its acceptance criteria and linked docs.
2. `git fetch`, create a worktree and branch off `origin/main`.
3. Read `README.md`, `CONTRIBUTING.md`, and `backend/README.md` as relevant; find the code with grep before editing.
4. Make the smallest change that meets the criteria, run the relevant checks, commit, push, open the PR with `Closes #<n>`.
5. Report the PR URL and anything you could not verify.

## Starting a session
1. Pick work: `gh issue list --state open --label week-1` (then `week-2` ... `week-5`). Take the lowest week with open issues, lowest number first, skipping issues whose open PR already exists (`gh pr list`). Phase view and gaps: `docs/process/codex-handoff.md`. One issue per PR. Issues without a week label (e.g. #91) are bugs or chores; ask the owner for priority.
2. Run locally (details: root `README.md` "Running locally", `backend/README.md`): `cd backend && cp .env.example .env` (fill `DB_*`, `JWT_SECRET`, `SEED_PASSWORD`), `npm ci`, `ALLOW_SEED=1 npm run seed` (disposable DB only), `npm run dev` (port 4000). Then `cd frontend && npm ci && npm run dev` (port 5173). Demo accounts are listed in `backend/README.md`.
3. Tests: `cd frontend && npm run lint && npm test && npm run build`; `cd backend && npm test`. Backend tests need SQL Server, a scratch DB named `SynoraT_<anything>` (e.g. `SynoraT_Local`) built from `database/schema.sql`, and an untracked `.env.test` (`DB_NAME=SynoraT_Local`, `PORT=0`, `SEED_PASSWORD`, `ALLOW_SEED=1`). Run `npm run seed:test` first. Never point tests at `SynoraV1*`; the guard refuses it.

## Before you finish
- [ ] Relevant tests, lint and build pass locally (CI runs the same).
- [ ] PR body has `Closes #<n>`; one issue, bounded scope, conventional commit title.
- [ ] No secrets, passwords, tokens, server IPs, hostnames or key paths in code, docs, issues or PR text; `.env*` untracked.
- [ ] Docs updated if behaviour or the API changed (`docs/technical/api-spec.md`).
- [ ] Not merged; report the PR URL and anything unverified.
