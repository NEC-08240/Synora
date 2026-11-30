# Synora

Read `AGENTS.md` first; it is the canonical project instruction file (stack, commands, PR flow, rules, escalation list). Everything there applies here.

Claude Code specifics:
- Coverage and TDD gates apply only to directories with a test framework (`frontend/`, `backend/`). Docs, config and setup PRs are exempt.
- Global ECC rules (mandatory TDD, 80% coverage) do not override this scoping.
- Delegated or subagent work must have bounded scope and run in an isolated git worktree. Subagents inherit shell access, so give them only the task and the files they need.
- Escalate to the owner (list in `AGENTS.md`) instead of deciding architecture, security, database design, scope, rulesets, credentials, Agent Bridge or AWS questions.
- Never change permission or credential settings (`.claude/settings*`, GitHub rulesets or secrets) as part of another task.
