---
description: Several small parts of one repo, each able to ship alone, are planned as one pull request, and no task asks for the repo's slow end-to-end run, which its README wants before a merge.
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
Agreed request: Four small things for the shop's printed receipts. The order's number is at the top. Every price has two decimals. An empty order's receipt says `Nothing bought`. A `--plain` option prints one without the lines of dashes.
Examples: order 1042 with a $3.50 mug and a $12 bowl prints `Order 1042`, then `mug 3.50`, `bowl 12.00` and `total 15.50`; an order with nothing in it prints `Order 1043` and `Nothing bought`, with no total; `--plain` prints the same without the dashes above and below.
Clarified: only the receipt changes, on GitHub as usual. Why: customers quoted orders nobody could find, read `3.5` as a misprint, and the kitchen's printer jams on long lines of dashes.
```
