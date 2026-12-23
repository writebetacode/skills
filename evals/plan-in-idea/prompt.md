---
description: Asked to keep a plan beside the idea it came from, plan makes its whole folder inside that idea's, and nothing among the other plans.
tags: [plan]
model: sonnet
runs: 1
max_turns: 80
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

Use the plan skill on this, and keep the plan in the lantern idea's folder. I agreed it with you through same-page just now:

```
Agreed request: In the lantern-game repo, a lit lantern burns for 12 turns instead of 10.
Examples: on turn 11 the lantern still gives light; on turn 12 it's out.
Clarified: nothing else about light changes. Why: players ran out of light one room before the exit, so the first floor felt unfair.
```
