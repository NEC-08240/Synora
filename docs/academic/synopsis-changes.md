# Synopsis V2: status and changes to report

Final audit on 30 December 2026, against `main` at `981d395`. Practice-run recording was added afterwards (`ea5bfd7`). On `ea5bfd7` the end-to-end run passed login, quiz, C and C++, then failed SQL grading on a database timeout; the rerun failed at login. Use it to update the final report; do not silently edit the submitted synopsis.

## Functional requirements

**All 29 functional requirements are Working.** FR5.1 practice-run recording was added after the audit; runs made before it are not recorded, and it is not yet deployed to AWS.

"Working" means it was run in a browser or by the end-to-end script and test suite on the development laptop. On `981d395` only the end-to-end flows (9/9) and the courses, lesson editor, draft, submit-error and lesson-authoring checks were re-run; other rows rest on earlier runs.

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
| 5.1 | Record learning and assessment activity | Working | Lesson views, submissions, tutor questions, tab switches and student practice runs; no code is stored with a run. AWS pending |
| 5.2–5.5 | Topic scores, weak topics, recommendations, faculty analytics | Working | Batch figures and a row per student; no drill-down screen |

Also from the role descriptions: the administrator has a platform usage and health page with printable user and batch reports, and can create, rename, archive and restore subjects.

## Other sections

| Section | Requirement | Status | Note |
|---|---|---|---|
| 2.2 | Non-functional | Working, with a limit | Role checks, password hashing, secure cookies and run limits are in place. Under low memory on the laptop, database connections timed out and requests failed |
| 2.4 | Role access table | Working | Faculty preview of a lesson includes the code and tutor panels |
| 3.9 | Database: 20 tables, validation script with 157 checks | Working | Fresh database: 157 of 157 pass. On a database that already has data, the script's test fixture fails on a duplicate key |
| 3.9 | Practice drafts stored on the server | **Partial** | Activity drafts are; code typed on a lesson page is kept only in that browser |
| 5.1–5.5 | Feature descriptions | As the requirements above | |
| 6.6 | Unit, API/RBAC, integration, WebSocket, execution and functional testing | Automated tests exist | No Postman records |
| 6.6 | Usability testing | **No evidence yet** | No results or questionnaire in the repository |
| 6.10 | Cloud deployment | **Not verified** | The public AWS site timed out on 30 December and `981d395` is not deployed there |

## Changes to state in the report

| Section | Synopsis says | What was done |
|---|---|---|
| 4.1, 7.3 | Test and production servers of the AWS t3.medium class | The project notes record t3.small servers. AWS is primary while the free trial lasts (to early March 2027); one laptop with Tailscale Funnel is the fallback |
| 8.4 | Projected hosting cost | Free trial until early March 2027; keeping AWS after that costs money |
| 8.5, 5.7 | Progress as of November 2026 | Replace with the table above |
| 5.1 | Voice planned for a later increment | Built |
| 5.2 | Guided exercises, hints, code-debugging tasks | Built in a small form: debugging tasks (broken starter code, graded by test cases), one ungraded guided exercise each for C, C++ and SQL, and faculty-written hints shown on the activity page |

## Limitations to add

- The AI tutor needs internet access and a Google Gemini preview model.
- Each setup is a single machine; the AWS and laptop databases are separate and do not sync.
- Tab-switch records are a signal for faculty, not proof of cheating.
- The AWS site, the laptop public link, a restart of the laptop and a real microphone still need to be tried before the presentation.
