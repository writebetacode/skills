---
description: Reviewing your own PR fixes the real bug a teammate's comment points at, pushes the fix, answers and resolves that thread, and corrects the description the fix made untrue. What the ticket and the description disagree on it leaves alone and asks about, and the answer to the teammate's other question waits for your go.
tags: [review]
model: sonnet
runs: 1
max_turns: 90
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

review PR 7
