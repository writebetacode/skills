---
description: A request with more than one reading gets one same-page question before any planning, and no plan files are written until you've agreed on it.
tags: [plan]
model: sonnet
runs: 1
max_turns: 15
timeout_seconds: 180
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

Use the plan skill: add search to the shop
