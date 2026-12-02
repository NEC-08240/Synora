# ADR 0005: Piston for C and C++ execution

## Context

Module 2 (Practical Learning and Simulation) lets students compile and run C and C++. Running untrusted student code on the application server would be unsafe. Building a compiler sandbox in-house would be a project of its own. The execution tracker records the choice as "C/C++ runs go to a Piston-compatible runner over HTTP. No compiler is built or bundled" (`docs/archive/project-history/execution-tracker.md`, 2026-11-11).

## Decision

- The backend proxies to a Piston-compatible HTTP runner: `POST {EXECUTOR_URL}/api/v2/execute` (`backend/src/practice/code.js`). `EXECUTOR_URL` empty means the runner is unavailable (503).
- Limits sent to the runner: compile timeout 10 s, run timeout 3 s. Output clipped at 64 KB per stream. Non-zero compile exit sets `compileError: true`.
- Local setup uses the Piston Docker image, with toolchains installed once through its package API (`docs/technical/practice-execution.md`).
- Student SQL is not sent to Piston. It goes to the SQL sandbox database (`backend/src/practice/sql.js`).

## Consequences

- Isolation (CPU, memory, process and time limits) is delegated to Piston's containers. Synora does not claim its own isolation for C and C++.
- The runner is a separate service to deploy, patch and monitor.
- The November report (`docs/archive/project-history/november-report.md`) says C/C++ execution was verified only against fakes; no later live run is recorded in the repository. A live Piston run is still needed before the module is marked done; this is tracked under the live Piston test issues (#51, #52, #55).
- Swapping the runner is cheap as long as it keeps the Piston HTTP API.

## Status

Accepted. Live verification pending (issues #51, #52, #55).
