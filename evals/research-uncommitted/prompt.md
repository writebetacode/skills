---
description: A bug that lives only in the user's uncommitted changes still gets reproduced and proven in a throwaway copy that carries those changes, its cause named as the uncommitted change, and the user's work in progress left exactly as it was.
tags: [research]
model: sonnet
runs: 1
max_turns: 70
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

Use the research skill: in the shop repo (./shop), test_code_any_case in test_cart.py fails (AssertionError: 59.94 != 54.0). find out why
