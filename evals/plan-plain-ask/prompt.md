---
description: Asked for a plan in plain words, the skill never named, Claude starts the plan skill instead of writing a plan of its own, and even for a clear bug it checks the request with them before looking into the cause.
tags: [plan]
model: sonnet
runs: 1
max_turns: 12
timeout_seconds: 180
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

create a plan for the coupon fix: a $5 coupon on a $3 order should bring it to $0, not below
