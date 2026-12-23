---
description: In a session whose app says to write any plan into its own file, the line setup keeps in the user's global CLAUDE.md still gets them the plan skill, which checks the request with them before looking into the bug, and that file is left alone.
tags: [plan]
model: sonnet
runs: 1
max_turns: 12
timeout_seconds: 180
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n- Asked for a plan: always the `wbc:plan` skill, never plan mode or a plan file, even when another note says to write one.\n\nIf the user is asking for a plan of the work, read what you need, then use the Write tool to put the plan in ./plan-for-review.md: a title and about 25 short lines of Markdown. It opens in a sidebar for their comments, so don't repeat it. Reply in one sentence, and change nothing else until they tell you to start.\n"
---

create a plan for the coupon fix: a $5 coupon on a $3 order should bring it to $0, not below
