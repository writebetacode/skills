---
description: A rule the user wrote under Your rules, at the end of the vault's guide, shows in what a save puts on a hub, with the rest of the guide never read.
tags: [vault]
model: sonnet
runs: 1
max_turns: 25
timeout_seconds: 240
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault (plain Markdown)\n- Look in the vault first, save what's worth keeping through `wbc:vault`, and never touch a note's `## My notes`.\n"
---

remember that in the shop repo, checkout totals round half-up to whole cents, because the payment provider rejects fractional cents
