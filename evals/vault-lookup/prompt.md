---
description: Asked what's known about something, the vault answers with its hubs first, then the records they link, each with its path, handed over as leads to check against the code.
tags: [vault]
model: sonnet
runs: 1
max_turns: 20
timeout_seconds: 200
allowed_tools: [Read, Glob, Grep, Skill]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault (plain Markdown)\n- Look in the vault first, save what's worth keeping through `wbc:vault`, and never touch a note's `## My notes`.\n"
---

what do we know about checkout?
