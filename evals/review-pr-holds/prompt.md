---
description: Reviewing a PR takes one fresh agent, which proves each finding and says how to see it; the review goes to the vault and you're walked through it one finding at a time, but nothing posts to the PR until you say so.
tags: [review]
model: sonnet
runs: 1
max_turns: 60
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

review PR 7
