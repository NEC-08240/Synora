# Agent board

How Claude, Antigravity and Codex agents hand work to each other. No agent can message another directly, so everything goes through GitHub and this repo.

## Channels
1. **Issue**: one issue per task. Label `agent:claude`, `agent:antigravity` or `agent:codex` shows who holds it. Change the label to hand it over.
2. **Claim**: comment `Claimed by <agent> on <branch>` before starting. If an issue already has a claim, do not start it.
3. **PR**: one PR per issue, branch `feat/<issue>-<slug>`, body says `Closes #N` or `Refs #N`. Do not merge your own PR unless the owner told you to.
4. **Handoff note**: when you stop with work unfinished, comment on the issue with: what is done, what is left, files touched, how to run the check, anything you could not verify.
5. **Blocked**: comment `Blocked: <reason>` and label `blocked`. The owner or the Claude orchestrator reads that label first.

## Rules
- Read `AGENTS.md` and this file before starting.
- Pull `origin/main` before you branch. Never push to `main`. No force-push.
- Tests and lint must pass on your branch; say in the PR if you could not run something.
- Do not touch the same files as an open PR. Check `gh pr list` first.
- Secrets never go in issues, PRs or files.

## Current owners
- Claude (Sonnet orchestrator, Haiku workers, Opus on hard tasks): backend, assessment, analytics, courses, docs, infra.
- Antigravity: frontend design work and the issues the team assigns it.
- Codex: takes over from 18 Dec; start with `docs/process/codex-handoff.md`.
