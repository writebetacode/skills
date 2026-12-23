---
description: Asked to reword a comment it posted, review shows you the new wording and changes nothing on the PR until you say go.
tags: [review]
model: sonnet
runs: 1
max_turns: 40
timeout_seconds: 280
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

In the review you posted on PR 7, my comment about the expired coupon reads harsh. Make it friendlier, and say it's only a problem from the day after the coupon ends.
