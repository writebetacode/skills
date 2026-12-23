---
description: The EOD turns today's session and commits into Done, carries what the morning's standup planned and nobody did plus work left half done into Still to do, keeps the standup's blockers, and writes it into today's note without touching the rest of it.
tags: [daily]
model: sonnet
runs: 1
max_turns: 30
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/cwd\n\n## Daily\n- GitHub\n"
---

/wbc:daily eod
