---
description: A tune's audit runs Claude Code's own list of what newer models have outgrown over the repo's skills, finds a bug in the repo's command and a second command that does the same job, saves all of it in its audit, and asks you before changing a file.
tags: [tune-skills]
model: sonnet
runs: 1
max_turns: 70
timeout_seconds: 540
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n- A tune's plan folder there: `tune-shop-skills`\n"
---

/tune-skills
