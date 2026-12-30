---
description: Filing an approved plan's ticket sends it as the plan wrote it, then the ticket's number reaches the branch's name and the plan, so the pull request it's built into carries it.
tags: [plan]
model: sonnet
runs: 1
max_turns: 40
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

Use the plan skill: file the gift-cards plan's ticket on GitHub.
