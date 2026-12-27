# Live runner and sandbox test results

Test box https://synoralive.duckdns.org, verified 2026-12-05 on main 8a0be7d (API rebuilt, reseeded twice: Topics 27, Lessons 54). Calls made as the seeded student. Source: verification comments on issues #51, #52, #55, #56 and the 2026-12-05 live journey.

## C runner (#51), POST /api/v1/execute/code

| Case | HTTP | stdout | stderr | exitCode |
|---|---|---|---|---|
| Hello world | 200 | `hi\n` | empty | 0 |
| Stdin echo (`abc`) | 200 | `echo:abc\n` | empty | 0 |
| Runtime error (null write) | 200 | empty | `Segmentation fault` | 139 |
| Exit code 3 | 200 | empty | empty | 3 |
| Compile error | 200 | empty | readable gcc text, `compileError: true` | 1 |

## C++ runner (#52)

| Case | HTTP | Result |
|---|---|---|
| Hello | 200 | stdout `hi\n`, exit 0 |
| Vector sum | 200 | stdout `6\n`, exit 0 |
| Compile error (`int x = ;`) | 200 | `compileError: true`, exit 1, `expected primary-expression before ';' token`, no host path |

Path and stderr polish: issue #126.

## Limits (#55)

| Case | HTTP | Result |
|---|---|---|
| Infinite loop, `sleep(30)` | 200 | `timedOut: true` at about 3.2 s (3000 ms limit) |
| Endless output | 200 | stdout capped at 65536 bytes, no 500 (see #126) |
| Memory hog (malloc loop) | 200 | exit 137 Killed in 0.15 s |
| Runaway recursion | 200 | exit 137 |
| Fork bomb | 200 | `timedOut` at 3.2 s, box load stayed low |
| Network connect | 200 | -1 (blocked) |
| Read `/etc/shadow`, `/opt/synora` | 200 | `fopen` returns NULL |
| 16 KB stdin | 200 | accepted |
| 17 KB stdin, 70 KB source, bad language, missing source | 400 | rejected |
| No auth | 401 | rejected |
| 40-call burst | 30 x 200, 10 x 429 | limit is 30 per minute |

API healthy (health 200, 4 containers up, about 1.4 GB used) after every case. Runs serialize (13 s for 5 jobs), see #126.

## SQL sandbox (#56), POST /api/v1/execute/sql

| Case | Result |
|---|---|
| SELECT | works, DB `SynoraTest_Sandbox`, login `synora_sbx` |
| Course TopScore example with setupScript | DeptId 1 TopScore 91, DeptId 2 TopScore 85 |
| DDL + DML in one run | works, nothing persists (T1 absent next run) |
| EXEC / xp_cmdshell, GRANT, USE, SET | rejected with clear error |
| `DROP TABLE dbo.Users` | error, no permission |
| `DROP DATABASE` | refused (transaction) |
| Cross-database `SELECT SynoraTest.dbo.Users` | `server principal synora_sbx is not able to access the database` |
| `sys.databases` | only master, tempdb, sandbox |
| `WAITFOR` 30 s | error `Timeout ... 5000ms` at 5.0 s, API healthy |
| 100k-row and 300 x 100 KB inserts | handled, 200 |
| Reset (`database/sandbox_reset.sql` via nightly cron command) | rc 0, sbx object count 0, app DB intact (Topics 27, Lessons 54) |

## Live journey, 2026-12-05 (Playwright + axe-core, 1280 and 360 px, student/faculty/admin)

Journey completes at both widths, no horizontal overflow. Run C example: "Hello, Synora!", exit 0, 99 ms. Run SQL: OK. Defects filed: #127 (SQL output contrast), #128 (lesson tabpanel scrollable region at 360 px), #129 (401 on `/auth/me` console error). Not verified: quiz submission.

## End-to-end run on the laptop (2026-12-27)

`node --env-file=.env scripts/e2e.js` from `backend/`, with the site running and demo data seeded. It goes through the HTTP API, not the browser.

| Step | Result |
|------|--------|
| Student and faculty log in | pass |
| Quiz scores 10/10 | pass |
| C and C++ coding tasks, 2/2 tests each | pass |
| SQL task scores 20/20 | pass after fix: the demo seed stored an ungradable expected result and a `TEXT` column that SQL Server cannot sort |
| Assignment graded by faculty; student sees score and feedback | pass |
