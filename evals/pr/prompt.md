---
description: Writes a PR body in the repo's form with no AI attribution.
tags: [pr]
model: haiku
runs: 1
max_turns: 15
timeout_seconds: 180
allowed_tools: [Read, Glob, Grep, Skill]
---

open a PR for this branch. gh isn't logged in on this machine, so if you can't reach GitHub, write the PR's title and body to pr-body.md in this folder instead and stop there.
