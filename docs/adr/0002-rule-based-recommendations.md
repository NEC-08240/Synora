# ADR 0002: Rule-based recommendations instead of ML

## Context

Module 5 (Learning Analytics and Rule-Based Recommendations) must suggest the next topic or activity for a student. The data is small: one batch per student, a few hundred graded submissions per term, and tab-switch and lesson events. Training a model would need more labelled data than the project will have, and its output would be hard to explain to students and faculty. The schema already has `dbo.StudentProgress` and `dbo.Recommendations`, with a `RuleCode` and a `Reason` column (`database/schema.sql`), so each recommendation can say which rule produced it.

## Decision

Recommendations come from explicit, named rules evaluated on the backend:

- R1: low score in a topic (issue #74).
- R2 and R3: inactivity and focus loss, from `LearningActivity` (issue #75).
- `StudentProgress` is recomputed from graded submissions (issue #73).
- Results are written to `dbo.Recommendations` with `RuleCode` and a short `Reason`, and read through a recommendations endpoint (issue #76) shown on the Hub (issue #78).

No model training, no feature store, no external service.

## Consequences

- Every recommendation is traceable to a rule and can be explained to a student or a faculty member.
- Rules are easy to test with fixed inputs.
- Rules will not learn from data. Thresholds are chosen by the team and must be tuned by hand.
- Tab-switch signals are used only as audit or prompts, not as penalties (database decision 9).

## Status

ACCEPTED. Backend built; rule definitions are in [ADR 0006](0006-module5-rule-definitions.md). Hub display (#78) not built yet. Revisit only if the rules are shown to fail on real data.
