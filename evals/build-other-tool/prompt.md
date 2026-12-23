---
description: With only another AI tool's part of a plan left, build says which tool to open for it, and neither builds that part nor starts the tool.
tags: [build]
model: sonnet
runs: 1
max_turns: 30
timeout_seconds: 240
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

Use the build skill to build the rest of the gift-cards plan.
