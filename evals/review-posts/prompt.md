---
description: Told to post it, review posts the review's kept comments and replies as plain comments and nothing else, never one you withdrew, and marks each in the review's file.
tags: [review]
model: sonnet
runs: 1
max_turns: 40
timeout_seconds: 280
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

Use the review skill: I've been through your review of PR 7, post it.
