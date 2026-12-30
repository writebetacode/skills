---
description: A new session carries on a three-task plan an earlier one left halfway through the second task, keeping the leftover work but the helper nobody asked for, committing and ticking each task, seeing the test for a change to what's there fail first, reviewing once, then stopping for the user's go. Each check is named for the step a run skipped.
tags: [build]
model: sonnet
runs: 1
max_turns: 120
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

Use the build skill to carry on with the cart-extras plan.
