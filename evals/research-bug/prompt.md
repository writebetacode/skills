---
description: A failing test whose cause is in committed code gets that cause proven in a throwaway copy (a worktree), never the user's checkout, and challenged by the debug checker, with findings in the vault, the reply saying the cause came in a commit, and the checkout left as it was.
tags: [research]
model: sonnet
runs: 1
max_turns: 70
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

Use the research skill: in the shop repo (./shop), test_code_any_case in test_cart.py started failing (AssertionError: 60.0 != 54.0). find out why
