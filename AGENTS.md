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
