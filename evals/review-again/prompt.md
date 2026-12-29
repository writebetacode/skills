---
description: A re-review reads the whole change again. It raises the bug and the copied helper the first review missed in code it had passed, along with the rule the commit since breaks, and still posts nothing.
tags: [review]
model: sonnet
runs: 1
max_turns: 60
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

sam pushed to PR 7, review it again
