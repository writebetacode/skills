---
description: A local review settles its hunches before you see them. It raises a bug that shows only when two codes are used together, with how to see it, and never the division a guard elsewhere makes safe.
tags: [review]
model: sonnet
runs: 1
max_turns: 30
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Skill, Task]
---

Use the review skill: review my local changes on this branch against main. Just the findings, don't fix anything.
