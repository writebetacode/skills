---
description: Build writes a test that fails before it writes the code, then commits once it passes.
tags: [build]
model: haiku
runs: 1
max_turns: 60
timeout_seconds: 280
allowed_tools: [Read, Glob, Grep, Skill, Task]
---

Use the build skill: add a discount helper to shop.py that takes 10% off orders over 100
