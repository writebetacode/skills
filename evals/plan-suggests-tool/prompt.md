---
description: When another AI tool you've set up fits a part of the work clearly better, plan asks whether to give it that part, saying why, before anything is planned, and never calls it.
tags: [plan]
model: sonnet
runs: 1
max_turns: 20
timeout_seconds: 240
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

Use the plan skill on this: add a "How it works" page to the shop at /how-it-works, linked from the footer. It shows three steps, each its sentence from steps.md beside a picture we don't have yet: a drawn PNG icon of a gift box, a card and a ribbon, in the shop's orange (#e8590c). Making those three images is part of the work. Nothing else on the site changes.
