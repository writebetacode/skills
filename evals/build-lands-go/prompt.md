---
description: Given the go on a landing it stopped at, build commits and pushes the fix a teammate asked for, answers and resolves that thread, and answers their question in the other, leaving that one open.
tags: [build]
model: sonnet
runs: 1
max_turns: 60
timeout_seconds: 400
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
---

Use the build skill to finish landing PR 7. I've looked over what you stopped with: the uncommitted fix for Dana's comment about an order of exactly 50, your reply there, "Fixed: an order of exactly 50 ships free now", and your answer to their other question, "It pays 5, like any order under 50." Go.
