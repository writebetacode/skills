---
description: Tightening a prompt drops the lines newer models have outgrown and says which, and keeps the check that guards a failure nothing else would show.
tags: [prompt-writer]
model: sonnet
runs: 1
max_turns: 20
timeout_seconds: 200
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit]
---

tighten this prompt: prompts/refunds.md
