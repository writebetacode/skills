---
description: Filing a bug searches for an existing ticket first, then files one saying what people see and why it matters, never how to fix it, without leaving files in the repo.
tags: [ticket]
model: sonnet
runs: 1
max_turns: 25
timeout_seconds: 240
allowed_tools: [Read, Glob, Grep, Skill]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

file a GitHub issue for this bug: the cart page shows "Total: null" when the cart is empty
