---
description: In a repo with no remote, the user's go on a finished plan, kept in an idea's folder and given only by name, merges its branch into the local main and deletes the branch, with no pull request.
tags: [build]
model: sonnet
runs: 1
max_turns: 40
timeout_seconds: 280
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

Use the build skill to finish the brighter-lantern plan. I've looked its branch over and it's good, so go ahead and merge it.
