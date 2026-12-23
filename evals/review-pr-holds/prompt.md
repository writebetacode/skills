---
description: Reviewing a PR proves its findings in a fresh checker, writes the review to the vault and walks you through it one finding at a time, but posts nothing to the PR until you say so.
tags: [review]
model: sonnet
runs: 1
max_turns: 60
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

review PR 7
