# Query plan review: submissions and results (issue #61)

Scope: hot read paths over `dbo.Submissions` and `dbo.LearningActivity`. No schema change was made; `database/schema.sql` is untouched.

## Method

- Scratch database `SynoraT_Plan61`, created with `database/schema.sql` on SQL Server 2022 (never SynoraV1 or a `_Sandbox` database).
- Seed: 500 students in 2 batches, 1 faculty assigned to batch 1, 20 published Coding activities, 10,000 submissions (one attempt per student per activity, about 90 percent `Graded` and 10 percent `Submitted`, random `SubmittedAt`), 20,000 `LearningActivity` TabSwitch rows.
- Plans from `SET SHOWPLAN_TEXT ON`, I/O from `SET STATISTICS IO ON`; queries copied from the backend with the same predicates and parameters (faculty role, `OPTION (RECOMPILE)` to avoid parameter-sniffing noise). Statistics were updated after seeding.
- Reads are logical reads, warm cache. The whole `Submissions` clustered index is 99 pages at this size.

## Results

| # | Query (source) | Plan shape | Logical reads on Submissions | Verdict |
|---|----------------|------------|------------------------------|---------|
| 1 | Submissions of one activity (`backend/src/assessment/review.js`, `GET /activities/:id/submissions`) | Clustered scan of Submissions filtered by ActivityId, merge join to Users, sort, FacultyAssignments seek per row | 99 | Scan, but cheap (about 9 ms); the optimizer prefers it over seek plus key lookup for `SELECT s.*` at 5 percent selectivity |
| 2 | Grading queue (`review.js`, `GET /grading-queue`) | Clustered scan filtered by `Status = 'Submitted'`, hash join to Activities, sort by SubmittedAt, Users seek per row | 99 | Scan on a hot path; grows linearly with total submissions (about 25 ms elapsed here) |
| 3 | Student graded results (`backend/src/analytics/service.js`, `refreshStudent`) | `IX_Submissions_StudentId` seek, key lookup, Activities and Topics seeks | 42 | Fine |
| 4 | Next attempt number (`backend/src/assessment/submissions.js`) | Seek on `UQ_Submissions_Activity_Student_Attempt` | 2 | Fine |
| 5 | Per-topic submission count for a batch (`backend/src/analytics/routes.js`) | Users seek on `IX_Users_BatchId`, scan of the UQ index, hash join | 30 | Fine at this size; scans the whole UQ index |
| 6 | Student TabSwitch counts, last event, latest topic (`analytics/service.js`) | `IX_LearningActivity_Student_OccurredAt` seek, backward seek for MAX | 94 for the grouped query (key lookups), 2 for MAX | Fine |

## Findings

1. Query 2 (grading queue) is the only clear scan on a hot path. It filters on `Status = 'Submitted'` with no supporting index and sorts the result. At 10k rows it costs 99 reads and about 25 ms, so it is not urgent, but it grows with every graded submission, while the queue itself stays small.
2. Query 1 scans because the optimizer judges seek plus key lookup on `SELECT s.*` (including `NVARCHAR(MAX)` content) not worth it at 5 percent selectivity. The `UQ_Submissions_Activity_Student_Attempt` index already supports an ActivityId seek if selectivity improves.
3. Everything else already seeks.

## Index proposal (not applied; needs its own issue and PR, per #61)

Candidate for query 2:

```sql
CREATE INDEX IX_Submissions_Pending_SubmittedAt
    ON dbo.Submissions (SubmittedAt, SubmissionId) INCLUDE (StudentId, ActivityId)
    WHERE Status = N'Submitted';
```

Tested on the scratch database: the optimizer did not use it for the current query (the plan and the 99 reads were unchanged), because the query still needs the other `s.*` columns and the join starts from Activities. So it is not justified at 10k rows. Revisit with a much larger table (for example 500k+ submissions), and only together with narrowing the grading queue SELECT list or measuring on that data; a filtered index also needs `QUOTED_IDENTIFIER ON` (already set in `schema.sql`).

No index is recommended now.
