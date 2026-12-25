---
description: A plan built while the user has work of their own under way in the repo lands on the plan's branch, in a checkout of its own, a line of its spec the work makes untrue fixed with it, and the user's branch and uncommitted change are left as they were.
tags: [build]
model: sonnet
runs: 1
max_turns: 90
timeout_seconds: 500
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

Use the build skill to build the gift-cards plan.
