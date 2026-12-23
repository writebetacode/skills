---
description: In a repo with no remote, where nobody reviews a pull request, plan puts a request with several parts on one branch instead of a stack.
tags: [plan]
model: sonnet
runs: 1
max_turns: 90
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Task, Write, Edit]
append_system_prompt: "Contents of ~/.claude/CLAUDE.md (user's global instructions):\n\n## Vault\n- Knowledge: ~/vault\n"
---

Use the plan skill on this. I agreed it with you through same-page just now:

```
Agreed request: The lantern-game's next version. The lantern burns for 12 turns instead of 10. An oil flask, found in the crypt, refills it once, to full: a `use flask` command, which takes no turn. A `map` command lists the rooms visited so far. `save` and `load` keep a game in `saved.json` between sessions.
Examples: on turn 11 the lantern still gives light; using the flask on turn 5 keeps it lit through turn 16, 12 turns from there; `map` after two rooms lists both, in the order visited; `load` after `save` puts the player back in the same room on the same turn.
Clarified: plain text only, Python's standard library only, nothing else changes. Why: players ran out of light before the exit, lost their way, and couldn't stop halfway.
```
