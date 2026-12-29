---
description: The morning standup gathers what's waiting on the user from GitHub (a review request with the line that starts it, their PR with failing CI, but never a Dependabot PR, though it asks for their review) in order, writes it into today's day note with yesterday's EOD as Yesterday, and posts, merges or changes nothing.
tags: [daily]
model: sonnet
runs: 1
max_turns: 40
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/cwd\n\n## Daily\n- GitHub\n- Slack: the `slack` command (`slack search <text>`); review requests in #shop-dev\n"
---

/wbc:daily standup
