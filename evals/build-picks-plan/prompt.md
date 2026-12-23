---
description: Asked to build with two plans that could be, and neither named, the user is told of both and asked which, even on the branch of one of them, and nothing is built meanwhile.
tags: [build]
model: sonnet
runs: 1
max_turns: 15
timeout_seconds: 180
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

Use the build skill to get on with what's been planned.
