# ADR 0004: SQL Server (Express for lab use) as the database

## Context

The project's systems-design and database-design phases were built around Microsoft SQL Server. The schema uses SQL Server features: `IDENTITY`, `DATETIME2`, `SYSUTCDATETIME()`, `ISJSON` checks and the cascade rules described in `docs/database/database-design.md`. The sandbox design relies on SQL Server database permissions and logins (`database/sandbox_setup.sql`). The sandbox reset script is written for SQL Server Express, which has no SQL Agent, so it runs from Windows Task Scheduler (`database/sandbox_reset.sql`, header comment).

## Decision

- SQL Server is the V1 engine (database decision 14). The backend uses `mssql` (`backend/package.json`).
- Application schema is `database/schema.sql`. Tests run against disposable databases whose names start with `SynoraT` (`backend/package.json` scripts and `backend/README.md`).
- Student SQL runs in a separate sandbox database with a low-privilege login, never the application database (`backend/src/practice/sql.js`).

## Consequences

- Schema uses T-SQL idioms and cannot move to PostgreSQL or MySQL without a rewrite. Some rules, for example "at least one option is correct", need triggers because SQL Server cannot express them declaratively (database design, section on quiz options).
- Express edition limits (database size, memory, no SQL Agent) apply to lab setups. Scheduled jobs use Windows Task Scheduler.
- Production edition is not fixed in the repository. Any deployment must confirm its limits against the sandbox and load-check plans (issue #86).

## Status

Accepted. Edition for production is not decided in the repository.
