---
description: Asked in plain words for a small change, the skill never named, Claude starts build, which writes the new function and its test together, with no run just to see it missing, commits once the test passes, then stops for the user's go, pushing nothing and opening no PR.
tags: [build]
model: sonnet
runs: 1
max_turns: 60
timeout_seconds: 280
allowed_tools: [Read, Glob, Grep, Skill, Task]
---

add `discount(amount)` to shop.py, returning the amount with 10% off when it's over 100 and the amount unchanged otherwise.
