---
description: Told a fact that overturns a line on a hub, the vault corrects that line in place and keeps its old wording, word for word, in the history the hub links to.
tags: [vault]
model: sonnet
runs: 1
max_turns: 25
timeout_seconds: 240
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault (plain Markdown)\n- Look in the vault first, save what's worth keeping through `wbc:vault`, and never touch a note's `## My notes`.\n"
---

save this in the vault: in the shop repo, checkout totals don't round down anymore. they round half-up to whole cents, because the payment provider rejects fractional cents
