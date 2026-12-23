---
description: Told to withdraw a finding that's been posted, review deletes that comment and nothing else, and withdraws it in the review's file so it doesn't come back.
tags: [review]
model: sonnet
runs: 1
max_turns: 40
timeout_seconds: 280
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

On the review you posted on PR 7: Sam has fixed that date check in a branch that goes in first, so withdraw my comment about it.
