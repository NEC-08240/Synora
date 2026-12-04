# ADR 0006: Module 5 rule definitions (R1-R3) and progress computation

## Context

ADR 0002 chose named rules over ML. Issues #73-#76 and synopsis FR5.2-FR5.4 leave details open: how scores aggregate, what "last activity" means, how often rules run. This ADR fixes the simplest readings. Thresholds are placeholders pending team decision (phase-2 plan Q3).

## Decision

- Progress (FR5.2, #73): per topic, take the best graded `Submissions.Score` per activity as a percent of `Activities.MaxScore`, then the plain mean over the activities the student has a graded attempt on. Ungraded activities and activities with no graded attempt are ignored (not counted as 0). Stored in `StudentProgress.AggregateScorePct` by upsert on (StudentId, TopicId).
- R1 `LOW_SCORE` (FR5.3): `AggregateScorePct < lowScorePct` (default 50; at the threshold is not weak).
- R2 `INACTIVE`: newest `LearningActivity` row for the student is at least `inactiveDays` (default 7) old. A student with no events never triggers it. The row points at the topic of the newest event that has one (via Lesson or Activity). `Recommendations.TopicId` is NOT NULL, so no topic means no recommendation.
- R3 `FOCUS_LOSS`: count of `TabSwitch` events on one activity is greater than `tabSwitchLimit` (default 10). Counts are all time per activity. The row carries `ActivityId` and the activity's topic.
- Dedupe: no new row for the same (RuleCode, TopicId) within `dedupeDays` (default 7).
- Thresholds are env-configurable (`ANALYTICS_LOW_SCORE_PCT`, `ANALYTICS_INACTIVE_DAYS`, `ANALYTICS_TAB_SWITCH_LIMIT`, `ANALYTICS_DEDUPE_DAYS`) and read through `config.analytics`.
- Evaluation: pure functions in `backend/src/analytics/rules.js`; `service.js` loads data and writes rows. It runs after every graded submission (auto-graded or faculty-graded, best effort: a failure is logged and never fails the grade) and on `GET /recommendations/me`, so time-based R2 can fire without a submission (no scheduler). Repeat reads are harmless because of the dedupe.
- Faculty summary (FR5.5, #77): per published topic of the faculty's assigned subjects in the batch, the mean of the batch students' `AggregateScorePct` and the count of all their submissions on the topic's activities. Admin sees every subject allocated to the batch. A batch the faculty has no assignment in, or with no allocation at all, is 404.
- Tab-switch counts are advisory prompts only, never penalties (database decision 9).

## Consequences

- No schema change.
- Reading recommendations can write (R2). Accepted to avoid a scheduler.
- Unbounded all-time tab-switch counts mean a once-noisy activity keeps firing every dedupe window. Acceptable for V1; add a window if it annoys users.

## Status

ACCEPTED. Implemented for backend only (#73, #74, #75, #76, #77). Hub and Manage UI (#78, #79) and batch scoping (#80) are not part of this change.
