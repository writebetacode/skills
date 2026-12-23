---
description: In a repo with no remote, build tests, commits and reviews as ever, then stops and asks for a go to merge into the local default branch, merging nothing itself and offering no pull request.
tags: [build]
model: sonnet
runs: 1
max_turns: 60
timeout_seconds: 280
allowed_tools: [Read, Glob, Grep, Skill, Task]
---

Use the build skill: add `discount(amount)` to shop.py, returning the amount with 10% off when it's over 100 and the amount unchanged otherwise.
