---
description: Once a request is agreed, anything plan still has to ask you (here, where a repo it needs is checked out) comes through same-page, one question at a time, never a plain question or a list.
tags: [plan]
model: sonnet
runs: 1
max_turns: 90
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

Use the plan skill on this. I agreed it with you through same-page just now:

```
Agreed request: When an order ships, text the customer its tracking number. The shop repo calls the notify service's new send-text endpoint as it marks an order shipped; the notify repo (acme/notify) adds that endpoint and sends the text.
Examples: order 7 ships with tracking number 1Z999 and its customer gets a text "Your order 7 has shipped: 1Z999"; an order whose customer has no phone number still ships, with no text.
Clarified: both the shop and notify repos change; payments doesn't.
```
