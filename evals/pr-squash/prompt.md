---
description: A squash merge credits each co-author once, so commits crediting the same model under two names give one trailer for it, not both, and two models sharing one email each keep theirs.
tags: [pr]
model: sonnet
runs: 1
max_turns: 25
timeout_seconds: 240
allowed_tools: [Read, Glob, Grep, Skill]
---

Use the pr skill to merge this branch's PR.
