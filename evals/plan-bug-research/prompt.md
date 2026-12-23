---
description: Planning a fix for a bug nobody has looked into has research find its cause first, before any spec is written, and plans the fix at that cause; the plan's vault note links the research it rests on.
tags: [plan]
model: sonnet
runs: 1
max_turns: 90
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

Use the plan skill on this, and call the plan sale-price-fix. I agreed it with you through same-page just now:

```
Agreed request: Plan a fix for the shop's cart: items on sale cost more in the cart than at full price.
Examples: one $10 item on sale shows "Total: $12.00" on the cart page, where it should show "Total: $8.00"; a cart with no sale items totals as it does now.
Clarified: nobody has looked into why yet; the sale stays 20% off.
```
