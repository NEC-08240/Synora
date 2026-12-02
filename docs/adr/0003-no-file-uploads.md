# ADR 0003: No file uploads for submissions

## Context

Students submit Assignment work and coding or SQL answers. Accepting arbitrary files would need virus scanning, storage, size limits, MIME checks, and a retention policy. None of that is in scope for V1, and the grading paths (`backend/src/assessment/graders/`) work on text: source code, SQL text and quiz answers.

## Decision

- Submissions are text only. Coding and SQL answers are sent as JSON strings, and Assignment answers as text (issue #62, "text answer").
- Lesson resources are external links only: `dbo.LessonResources.Url` is `NVARCHAR(500)` and the schema comment reads "external URL only; no uploads in V1" (`database/schema.sql`, line 162).
- The backend has no multipart or upload middleware. Request bodies are JSON with a 1 MB limit (`backend/src/app.js`).
- Short-answer free text is also excluded (database decision 6).

## Consequences

- No file storage, malware scanning or retention work in V1.
- Faculty cannot grade binary artefacts (for example, a Word document or a compiled binary). They must be pasted as text or linked.
- Adding uploads later means a new storage design, a schema change to `Submissions`, and a new ADR that supersedes this one.

## Status

Accepted.
