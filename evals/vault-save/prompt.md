---
description: Asked to remember a decision about a repo, the vault puts it on the repo's hub as one dated line linking its record or day, leaving the user's own notes and every other line as they were.
tags: [vault]
model: sonnet
runs: 1
max_turns: 25
timeout_seconds: 240
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault (plain Markdown)\n- Look in the vault first, save what's worth keeping through `wbc:vault`, and never touch a note's `## My notes`.\n"
---

remember that in the shop repo, checkout totals round half-up to whole cents, because the payment provider rejects fractional cents
