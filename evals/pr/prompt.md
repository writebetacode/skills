---
description: Opens a PR whose body is in the repo's form, with no AI attribution and no closing keyword, so merging never closes the ticket.
tags: [pr]
model: sonnet
runs: 1
max_turns: 20
timeout_seconds: 180
allowed_tools: [Read, Glob, Grep, Skill]
---

Use the pr skill to open a PR for this branch.
