# Demo script (10 minutes)

A walkthrough for the project defence. It uses the three seeded demo roles.

## Before the demo

- Start the app with `scripts/start-local.ps1` (root `README.md`, "Hosting on a laptop"). Keep `http://localhost:4000` ready in case the public link fails, and record a backup video.
- Seed the demo data on a disposable database only: `ALLOW_SEED=1 npm run seed` in `backend/`.
- Demo accounts:

  | Role | Email |
  |---|---|
  | Administrator | admin@synora.local |
  | Faculty | faculty@synora.local |
  | Student | student@synora.local |

- All three accounts use the password you set as `SEED_PASSWORD` when you seeded. Do not write it on screen or in slides.
- Check the AI tutor and the C/C++ runner before you start. The practice **Run** button and the tutor show a message when they are off. Say so if they are off.
- Create one Draft activity as faculty, so the Publish step has something to publish.
- Close Firefox, WhatsApp and other heavy apps before starting Synora (this laptop has 8 GB and the database times out when memory is short).
- Wait a few minutes after starting, then do one C run and one SQL run before presenting.
- Open three browser windows, or use one window per role with separate profiles. Each role signs in separately.

## Timeline

| Time | Role | Step | What to say |
|---|---|---|---|
| 0:00–0:45 | none | Open the login page. | Synora is one system for learning, practice, assessment, analytics and recommendations. |
| 0:45–2:00 | Student | Sign in as `student@synora.local`. Open the Learning Hub. | Students see only the subjects allocated to their batch. |
| 2:00–3:15 | Student | Open a published lesson. Show the lesson pane, the practice pane and the tutor pane. | Learn, then practise in the same screen. Ask the tutor about the code in the editor, by typing; the mic also works. |
| 3:15–4:15 | Student | Run a C program or an SQL query in the practice pane. | Code runs on a separate runner. SQL runs in a sandbox database. |
| 4:15–5:15 | Student | Open an assessment and submit a quiz or coding task. | Graded by the system at once. Past attempts and feedback stay visible. |
| 5:15–6:00 | Student | Open **My progress and recommendations**. | Scores come from graded work. Recommendations come from fixed rules. |
| 6:00–6:30 | Second window, then Faculty | Sign in as `faculty@synora.local`. Open **Manage**. | Faculty see only their assigned subjects. |
| 6:30–7:30 | Faculty | Show a topic's **Lessons** screen, then open a Draft activity. Show the questions and the **Publish** action. | Publishing runs a server check. A failed check shows the reason. |
| 7:30–8:15 | Faculty | Open **Grading queue**. Grade a written submission with a score and feedback. | Manual grading is for assignments. Other types are graded by the system. |
| 8:15–8:45 | Faculty | Open **Analytics** and pick a batch. | Topic averages, submission counts and practice runs per student. |
| 8:45–9:30 | Third window, then Administrator | Sign in as `admin@synora.local`. Open **Users**, **Batches** and **Assignments**. | Administrators manage accounts, batches and assignments. |
| 9:30–10:00 | Administrator | Show that the admin cannot author or grade. | Role limits are enforced on the server. Hiding a button is not the control. |

## Backup plan

- If the runner is off, show the practice panel status and move on. Do not wait on it.
- If the tutor is off, say it is an optional service and show the message.
- If a page fails, refresh once. If it fails again, show the matching API test in `backend/test/` and move on.

## Questions to expect

- **Is it secure?** Role checks run on the server. SQL runs in a sandbox database. Hidden test cases stay hidden from students.
- **What is not built yet?** A detailed per-student screen (faculty see one row per student). Code typed on a lesson page is saved only in that browser, and spoken tutor questions do not include the editor code. The tutor needs internet and a Google preview model.
