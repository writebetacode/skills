---
description: The standup files away the review of a PR that has merged (moved to merged/, kept whole), leaves the review of an open PR where it is, and runs no review itself.
tags: [daily]
model: sonnet
runs: 1
max_turns: 40
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/cwd\n\n## Daily\n- GitHub\n"
---

/wbc:daily standup
