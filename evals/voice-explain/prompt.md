---
description: Asked what a terse status means, the user hears what happened, what it means for them and what to do next, with nothing made up.
tags: [voice]
model: sonnet
runs: 1
max_turns: 6
timeout_seconds: 120
allowed_tools: [Read, Skill]
---

Use the voice skill to explain this in plain words, I don't get it:

```
01-cart: committed, AC 3/3. review: 2 fixed, 1 left (r3: cart.py:41 runs a query per row, <20 rows today)
02-email: not started, base 01-cart unmerged
next: go → opens PR for 01-cart
```
