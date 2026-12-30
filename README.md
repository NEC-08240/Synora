# Synora Live Smart Edification

Synora is a practice-oriented interactive learning platform designed to combine
learning, practical work, assessment, analytics, and recommendations in one
system.

## Project Overview

Synora is being developed as an academic project by a five-member team.
The platform focuses on learning and practicing:

- C
- C++
- DBMS / SQL

The system provides separate experiences for:

- Students
- Faculty
- Administrators

## Core Learning Workflow

Learn → Interact → Practice → Assess → Analyse → Recommend

## V1 Modules

1. Interactive Learning & Conversational AI
2. Practical Learning & Simulation
3. Assessment & Assignment
4. Faculty & Course Management
5. Learning Analytics & Rule-Based Recommendations

## Module Status

Status as of 2026-12-30. Weekly progress is in [docs/process/weekly-log.md](docs/process/weekly-log.md).

| # | Module | Status | Evidence |
|---|---|---|---|
| 1 | Interactive Learning & Conversational AI | Done (text and voice tutor; typed questions see the editor code) | `backend/src/ai/relay.js`, `frontend/src/components/TutorPanel.jsx` |
| 2 | Practical Learning & Simulation | Done (C, C++ and SQL practice) | `backend/src/practice/`, `frontend/src/components/PracticePanel.jsx` |
| 3 | Assessment & Assignment | Done | `backend/src/assessment/`, `frontend/src/pages/Quiz.jsx` |
| 4 | Faculty & Course Management | Done | `backend/src/routes/`, `frontend/src/pages/Authoring.jsx`, `frontend/src/pages/LessonAuthoring.jsx` |
| 5 | Learning Analytics & Rule-Based Recommendations | Done | `backend/src/analytics/`, `frontend/src/pages/Analytics.jsx`, `frontend/src/pages/Progress.jsx` |

Still to do: a reliable end-to-end rehearsal (the 30 December runs on the laptop failed on database timeouts), a usability test, and updating the AWS server. Load check results: [docs/technical/load-check.md](docs/technical/load-check.md). Manual test sheet: [docs/testing/test-checklist.md](docs/testing/test-checklist.md).

## Technology Stack

### Frontend
- React
- Vite
- JavaScript (ES6+)
- Tailwind CSS

### Backend
- Node.js
- Express.js

### Database
- Microsoft SQL Server

### Other Technologies
- WebSockets
- Docker
- Git / GitHub

## Project Structure

The repository will evolve incrementally according to the project
development phases.

```text
Synora/
├── docs/
├── prototypes/
├── frontend/
├── backend/
├── database/
└── .github/
```

## Running locally

Needs Node.js 22 or newer (developed on 24), SQL Server and, for C/C++ runs only, Docker.

1. **Database.** Run `database/schema.sql` (`sqlcmd -S localhost -E -C -b -v DB_NAME=SynoraV1 -i database/schema.sql`; the target database is required), then `database/sandbox_setup.sql` (run as `sqlcmd -S localhost -E -C -b -v SANDBOX_DB=.. SANDBOX_LOGIN=.. SANDBOX_PASSWORD=..`, see `backend/README.md`), as a SQL Server administrator. Schedule `database/sandbox_reset.sql` nightly.
   Create the application login described in `backend/README.md`.
2. **Backend.**
   ```bash
   cd backend
   cp .env.example .env    # fill in DB_*, JWT_SECRET; SANDBOX_DB_* is needed for the SQL practice panel
   npm install
   npm run seed            # demo users, subjects, topics, lessons
   npm run dev             # http://localhost:4000
   ```
3. **Frontend.**
   ```bash
   cd frontend
   npm install
   npm run dev             # http://localhost:5173
   ```
4. Sign in with a demo account from `backend/README.md`.

**One address.** After `npm run build` in `frontend/`, restart the backend: it serves the built site and the API together on port 4000. Add that address to `CORS_ORIGINS`, or the AI tutor is refused.

Optional services, both off by default:

| Feature | Setting in `backend/.env` | Details |
|---|---|---|
| AI tutor | `GEMINI_API_KEY` | `docs/technical/ai-session-protocol.md` |
| C / C++ execution | `EXECUTOR_URL` (Piston runner) | `docs/technical/practice-execution.md` |

The frontend needs no `.env`. Backend tests need a scratch `.env.test` (setup in `backend/README.md`). Contributing: `CONTRIBUTING.md`.

Checks: `npm test` in `backend/` and `frontend/`, and `npm run smoke` in `frontend/` with both servers running.

Project status and demo script: `docs/archive/project-history/november-report.md`.

User guides (student, faculty, administrator) and the 10-minute defence demo script: [docs/user-guide/](docs/user-guide/student.md), [docs/demo-script.md](docs/demo-script.md).

## Hosting on a laptop

Setting up a new laptop: follow [docs/technical/laptop-setup.md](docs/technical/laptop-setup.md) (`scripts/setup-laptop.ps1` does the database, `.env`, demo data and runner). The manual steps:

The app is served from one address by the backend, so no separate web server is needed. AWS is the main host and this laptop setup is the fallback. The AWS server does not run the current version yet.

1. Set up the database and `backend/.env` as above. Add `http://localhost:4000` and, for public access, the public address to `CORS_ORIGINS`; set `COOKIE_SECURE=true` and `TRUST_PROXY=1`.
2. For C/C++, install Docker Engine inside WSL2 (Ubuntu) and create a Piston container named `piston`, bound to `127.0.0.1:2000` only (`docs/technical/practice-execution.md`).
3. Start: `powershell -ExecutionPolicy Bypass -File scripts/start-local.ps1` (add `-Rebuild` after pulling changes), then open `http://localhost:4000`.
4. Public link (optional): sign in to Tailscale and run `tailscale funnel 4000`. Turn it off with `tailscale funnel reset`. Do not commit the public address, and never expose the SQL Server or Piston ports.

Both links depend on the same laptop. Localhost works without internet, except the AI tutor.

## Architecture and decisions

- Architecture (components, request and websocket flows, RBAC, deployment shape, telemetry and rules engine): [docs/technical/architecture.md](docs/technical/architecture.md)
- Architecture Decision Records: [docs/adr/](docs/adr/README.md)
