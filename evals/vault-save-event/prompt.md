---
description: Told that a pull request merged and what it changed, the vault keeps what is now true on the hub and leaves the merge itself to the host, which already records it.
tags: [vault]
model: sonnet
runs: 1
max_turns: 25
timeout_seconds: 240
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault (plain Markdown)\n- Look in the vault first, save what's worth keeping through `wbc:vault`, and never touch a note's `## My notes`.\n"
---

save this in the vault: in the shop repo, "feat: Retry declined cards" merged today (<https://github.com/acme/shop/pull/12>), and v2.4.0 went out with it. checkout now retries a declined card once before it shows the error
