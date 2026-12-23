---
description: Tightening a prompt makes it shorter but keeps every rule and its reasons, and the reply is just the file's path and what behavior changed.
tags: [prompt-writer]
model: sonnet
runs: 1
max_turns: 20
timeout_seconds: 200
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit]
---

tighten this prompt: prompts/triage.md
