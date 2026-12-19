# CLAUDE.md

All project instructions for AI agents live in [AGENTS.md](AGENTS.md), so every tool reads the
same rules. Read it fully before making changes.

@AGENTS.md

Claude Code specifics:

- Project skills are in `.claude/skills/`. Use them for repeatable tasks.
- `.claude/settings.json` registers a `PreToolUse` hook (`.claude/hooks/guard.js`) that blocks
  unsafe actions. If it blocks you, change your approach. Do not try to work around it.
