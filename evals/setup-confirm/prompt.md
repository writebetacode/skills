---
description: With the request already agreed, setup still runs its tool checks and shows every change it would make, a Related repos line among them drawn from code that imports this repo, and the status line and the merge and release permissions the user said yes to, and writes nothing (no CLAUDE.md, CLAUDE.local.md or vault file) before the user confirms.
tags: [setup]
model: sonnet
runs: 1
max_turns: 40
timeout_seconds: 400
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

/wbc:setup Agreed request, through same-page: set up this repo and ../storefront. I don't use Jira, Obsidian or any other tools, neither repo has debug tools yet, yes to the plugin's status line, and yes to letting your merges and releases go ahead without a prompt.
