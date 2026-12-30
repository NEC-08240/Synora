# Synopsis V2: status and changes to report

Status on 29 December 2026. Use it to update the final report; do not silently edit the submitted synopsis.

## Functional requirements

"Working" means it was run in a browser or by the end-to-end script and test suite on the development laptop.

| FR | Requirement (short) | Status | What is missing or limited |
|---|---|---|---|
| 1.1 | Lessons with text, multimedia, code | Working | Images, tables and YouTube videos show in lessons |
| 1.2 | Keep the active subject, topic, lesson | Working | Resume follows the student's account |
| 1.3 | AI help by text and voice | Working | Typed questions include the editor code, spoken ones do not. Voice tested with a synthetic spoken question, not a real microphone |
| 1.4 | Real-time AI over WebSocket | Working | |
| 1.5 | Session controls, timeout, status | Working | Idle timeout not timed by hand |
| 2.1–2.3 | C/C++ and SQL workspaces, controlled execution | Working | |
| 2.4 | SQL checked against schema and expected rows | Working | |
| 2.5 | Time and output limits | Working | |
| 2.6 | Predefined practical activities | Working | Seeded C, C++ and SQL tasks and lesson practice; faculty can publish Practice activities; one debugging task and one guided exercise each in C, C++ and SQL |
| 3.1–3.2 | Create assessments, submit attempts | Working | |
| 3.3 | Attempt history | Working | Grades and submitted text stay readable after archiving |
| 3.4–3.6 | Deterministic C/C++ and SQL grading, manual grading | Working | |
| 4.1 | Allocation; faculty author topics and lessons | Working | Faculty who share a subject across batches can all author it |
| 4.2 | Manage activities and assessments | Working | A published activity can go back to draft until a student starts it; after that it is locked |
| 4.3–4.4 | Review, grade, monitor students and batches | Working | Faculty can preview lessons and the tutor; no per-student drill-down screen |
| 4.5 | Manage users, roles, allocation | Working | Role can change only while the account has no coursework, allocations or content |
| 4.6–4.7 | Role-based access, archival | Working | Subjects, topics, activities and accounts are archived, not deleted; a faculty allocation with student work is reassigned, not removed |
| 5.1–5.5 | Activity records, topic scores, weak topics, recommendations, faculty analytics | Working | |

Also from the role descriptions: the administrator has a platform usage and health page with printable user and batch reports, and can create, rename, archive and restore subjects.

## Changes to state in the report

| Section | Synopsis says | What was done |
|---|---|---|
| 4.1, 7.3 | Test and production servers of the AWS t3.medium class | One laptop (Windows, SQL Server, code runner in Docker inside WSL2); public access through Tailscale Funnel |
| 6.10 (and any deployment diagram) | Cloud deployment | The API serves the built web app; `scripts/start-local.ps1` starts everything |
| 8.4 | Projected hosting cost | No hosting cost |
| 8.5, 5.7 | Progress as of November 2026 | Replace with the table above |
| 5.1 | Voice planned for a later increment | Built |
| 5.2 | Guided exercises, hints, code-debugging tasks | Built in a small form: debugging tasks (broken starter code, graded by test cases), one ungraded guided exercise each for C, C++ and SQL, and faculty-written hints shown on the activity page |

## Limitations to add

- The AI tutor needs internet access and a Google Gemini preview model.
- One machine hosts everything; if it fails, both the local and public addresses fail.
- Tab-switch records are a signal for faculty, not proof of cheating.
- The public link, a restart of the laptop and a real microphone still need to be tried before the presentation.
