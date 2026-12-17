---
description: Writes a PR body in the repo's form with no AI attribution; gh can't reach GitHub here, so the body is graded from pr-body.md.
tags: [pr]
model: haiku
runs: 1
max_turns: 15
timeout_seconds: 180
allowed_tools: [Read, Glob, Grep, Skill]
---

Use the pr skill to open a PR for this branch. gh can't reach GitHub here, so write the body where the skill says, copy it to pr-body.md in this folder, and stop once gh fails.
