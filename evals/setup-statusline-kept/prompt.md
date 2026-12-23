---
description: Settings you already have stay yours. With fork mode already set to another value and a status line of their own, setup's shown changes leave both as they are, it doesn't offer the plugin's status line, and it writes nothing before the user confirms.
tags: [setup]
model: sonnet
runs: 1
max_turns: 40
timeout_seconds: 400
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

/wbc:setup Agreed request, through same-page: set up this repo. I don't use Jira, Obsidian or any other tools, it has no debug tools yet, and keep Claude Code's prompts for merges and releases.
