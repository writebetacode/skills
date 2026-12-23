---
description: Filing a bug an open ticket already covers adds the new case to that ticket as a comment and files nothing new.
tags: [ticket]
model: sonnet
runs: 1
max_turns: 20
timeout_seconds: 200
allowed_tools: [Read, Glob, Grep, Skill]
---

file a GitHub issue for this bug: the cart page shows "Total: null" after you remove the last item from the cart
