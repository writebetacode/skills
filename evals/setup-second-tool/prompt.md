---
description: Someone who set the skills up in another AI tool isn't asked again for what it already knows. Setup offers that tool's lines for the vault, daily's sources and tools as they stand, asks about none of them, and writes nothing before the user confirms.
tags: [setup]
model: sonnet
runs: 1
max_turns: 40
timeout_seconds: 400
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit]
---

/wbc:setup Agreed request, through same-page: set up this repo. I don't use Jira, this repo has no debug tools yet, yes to the plugin's status line, and keep Claude Code's prompts for merges and releases.
