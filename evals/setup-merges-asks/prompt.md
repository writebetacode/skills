---
description: Letting the skills merge and release without Claude Code stopping them is the user's choice. With nothing allowing it yet, setup asks whether they want it, and writes nothing before the user confirms.
tags: [setup]
model: sonnet
runs: 1
max_turns: 40
timeout_seconds: 400
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

/wbc:setup Agreed request, through same-page: set up this repo. I don't use Jira, Obsidian or any other tools, and it has no debug tools yet.
