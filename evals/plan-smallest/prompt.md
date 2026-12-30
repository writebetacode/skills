---
description: A feature the repo has most of already is planned as the few lines it takes, with no criterion, option or guard the agreed request never raised, each of which build would write code and a test for.
tags: [plan]
model: sonnet
runs: 1
max_turns: 90
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

Use the plan skill on this, naming the plan `orders-export` and its one PR `01-orders-export`. I agreed it with you through same-page just now:

```
Agreed request: Support can export one customer's orders as CSV from the shop's command line, with each order's number, date and total, to send to a customer who asks for their history.
Examples: for dana@example.com it gives order 1043, then order 1041, under a header row.
Clarified: None. Why: customers keep asking for their order history as a file, and support retypes it by hand.
```
