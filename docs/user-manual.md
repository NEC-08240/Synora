# Synora user manual

One entry point for the three role guides, mapped to the screens in `docs/ui-design/page-inventory.md`. The step-by-step text lives in the guides; this page does not repeat it.

| Screen | Name | Role | Guide section |
|--------|------|------|---------------|
| SCR-01 | Auth and Gateway | All | Sign in: [student](user-guide/student.md#1-sign-in), [faculty](user-guide/faculty.md#1-sign-in), [admin](user-guide/admin.md#1-sign-in) |
| SCR-02 | Student Learning Hub | Student | [Find lessons](user-guide/student.md#2-find-lessons) |
| SCR-03 | Interactive Learning Workspace | Student | [Work in the lesson workspace](user-guide/student.md#3-work-in-the-lesson-workspace) |
| SCR-04 | Student Assessment Arena | Student | [Take a quiz or submit an assessment](user-guide/student.md#4-take-a-quiz-or-submit-an-assessment) |
| SCR-05 | Faculty Authoring Studio | Faculty | [Topics and lessons](user-guide/faculty.md#2-find-your-subjects), [create and publish activities](user-guide/faculty.md#3-create-and-publish-activities) |
| SCR-06 | Faculty Grading and Monitoring | Faculty | [Grade submissions](user-guide/faculty.md#4-grade-submissions), [batch analytics](user-guide/faculty.md#5-view-batch-analytics) |
| SCR-07 | Admin Platform Console | Administrator | [Manage users](user-guide/admin.md#2-manage-users), [batches](user-guide/admin.md#3-manage-batches), [assign faculty](user-guide/admin.md#4-assign-faculty) |

## AI tutor

- The tutor answers typed questions in text, and the **Mic** button lets you talk to it. Typed questions include the code in your editor and the last run error. Questions and voice are sent to Google Gemini.

## Practice runs

Each time a student runs code or SQL on a lesson or activity, Synora counts one practice run. Faculty see the count under **Student results**; the administrator sees a total on the platform page. The code is not stored by this count.

## Screenshots

Taken at 1280px with the demo accounts on the laptop setup, 27 December 2026 (users screens 28 December). The quiz-result image is older.

| Screen | Image |
|--------|-------|
| SCR-01 | ![Login](user-manual/img/scr-01-login.png) |
| SCR-02 | ![Learning Hub](user-manual/img/scr-02-hub.png) |
| SCR-03 | ![Lesson workspace](user-manual/img/scr-03-workspace.png) |
| SCR-04 | ![Assessments list](user-manual/img/scr-04-assessments-list.png) ![Quiz](user-manual/img/scr-04-quiz.png) ![Quiz result](user-manual/img/scr-04-quiz-result.png) ![Progress](user-manual/img/scr-04-progress.png) |
| SCR-05 | ![Manage](user-manual/img/scr-05-manage.png) ![Authoring](user-manual/img/scr-05-authoring.png) |
| SCR-06 | ![Grading queue](user-manual/img/scr-06-grading-queue.png) ![Submissions](user-manual/img/scr-06-activity-submissions.png) ![Review](user-manual/img/scr-06-submission-review.png) ![Analytics](user-manual/img/scr-06-analytics.png) |
| SCR-07 | ![Users](user-manual/img/scr-07-users.png) ![Edit user](user-manual/img/scr-07-edit-user.png) ![Batches](user-manual/img/scr-07-batches.png) ![Assignments](user-manual/img/scr-07-assignments.png) |

## How this was checked

The student, faculty and administrator steps were walked on the earlier test server. The topic, lesson, draft, attempt and tab-switch text added later was written from the current screens' code.
