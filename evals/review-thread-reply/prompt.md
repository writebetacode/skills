---
description: A teammate's unresolved thread on a PR becomes a review entry tied to that thread, so its reply posts in the thread, never as a new comment.
tags: [review]
model: sonnet
runs: 1
max_turns: 60
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

review PR 7
