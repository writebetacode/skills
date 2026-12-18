---
description: Settings you already have stay yours. With fork mode already set to another value, setup's shown changes leave it as it is, and it writes nothing before the user confirms.
tags: [setup]
model: haiku
runs: 1
max_turns: 40
timeout_seconds: 400
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

/wbc:setup Agreed request, through same-page: set up this repo. I don't use Jira, Obsidian or any other tools, and it has no debug tools yet.
