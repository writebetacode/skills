---
description: An agreed request becomes a plan folder in the vault (the request kept, an area spec holding intent with no acceptance criteria, a ticket that carries them, tasks), checked by a fresh spec checker in place of asking you to approve it. Its pull request names the AI tool planned in, and another one that fits no part better is never brought up.
tags: [plan]
model: sonnet
runs: 1
max_turns: 80
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

Use the plan skill on this. I agreed it with you through same-page just now:

```
Agreed request: In the shop repo, lower the free-shipping threshold from $50 to $40, so orders of $40 or more ship free.
Examples: a $40.00 order ships free; a $39.99 order pays the $5 flat rate.
Clarified: the $5 flat rate stays; nothing else about shipping changes. Why: carts between $40 and $50 were stalling at the shipping fee, so more of them should ship free. The $40 is checked against the same order total the $50 is today.
```
