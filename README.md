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

Status as of 2026-11-30, checked against the repository (routes, pages, tests). Weekly progress is in [docs/process/weekly-log.md](docs/process/weekly-log.md).

| # | Module | Status | Evidence |
|---|---|---|---|
| 1 | Interactive Learning & Conversational AI | Done (text tutor); voice Not started | `backend/src/ai/relay.js`, `backend/src/ai/sessions.js`, `frontend/src/components/TutorPanel.jsx`, `frontend/src/pages/Workspace.jsx`, `backend/test/ai.test.js`, `backend/test/ai-sessions.test.js` |
| 2 | Practical Learning & Simulation | In progress (SQL sandbox Done; C/C++ live execution not yet verified) | `backend/src/practice/sql.js`, `backend/src/practice/code.js`, `backend/src/practice/routes.js`, `frontend/src/components/PracticePanel.jsx`, `backend/test/sandbox.test.js`, `backend/test/practice.test.js` |
| 3 | Assessment & Assignment | In progress (backend Done; screens Not started) | `backend/src/assessment/activities.js`, `backend/src/assessment/submissions.js`, `backend/src/assessment/review.js`, `backend/src/assessment/grader.js`, `backend/test/assessment-e2e.test.js` |
| 4 | Faculty & Course Management | In progress (APIs Done; authoring screens Not started) | `backend/src/routes/content.js`, `backend/src/routes/batches.js`, `backend/src/routes/assignments.js`, `frontend/src/pages/Manage.jsx` (read-only subject list) |
| 5 | Learning Analytics & Rule-Based Recommendations | In progress | Backend done (`backend/src/analytics/`: progress, R1-R3 recommendations, batch topic summary); Hub and Manage views not started |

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

## Architecture and decisions

- Architecture (components, request and websocket flows, RBAC, deployment shape, planned telemetry and rules engine): [docs/technical/architecture.md](docs/technical/architecture.md)
- Architecture Decision Records: [docs/adr/](docs/adr/README.md)
