# This repo's rules

Agents working in this repo follow a few rules of its own, on top of what the shipped skills do. They let an agreed request run through to its merge without a go at each step, keep every spec true as the skills change, and keep your installed plugin current after a release. They're for whoever maintains this repo, and change nothing for people who install the plugin.

## Why

This repo is built by agents end to end, and every go the skills waited for got the same answer. Specs drifted from the skills they describe when changes skipped them. After each release, the installed plugin also stayed a version behind until it was updated by hand.

## What

The rules live in the repo's `AGENTS.md`, which every session here reads. Where one of them and a skill's own wait differ, the repo's rule wins here.

## Behaviour

- Once a request is agreed up front through `same-page`, the skills carry it through without waiting for a go: `build` commits each task, opens the PR, merges it, then prunes the branches and archives the plan.
- They come back to you only for a question only you can answer, work drifting from what was agreed, or a checker's or reviewer's finding the agent disagrees with.
- A failing step still stops where its skill says; only the waits for a go are gone.
- Findings `build`'s end review marks as possibly worth withdrawing are left unfixed and named in the final reply, without stopping.
- A change to what a skill, agent, script or repo rule does updates its spec in the same commit, so every spec stays true.
- New work starts on its own branch; follow-up work asked for in the same session stays on that session's branch until it merges, unless you ask for its own.
- Nothing starts a release but you.
- After a release here, your installed plugin is updated in Claude Code, and re-imported into `agy` if it's installed, and you're told a restart loads it.

## Decisions

- **No go between agreeing and merging, in this repo only**: Why: every go was answered the same way. The rule sits in the repo's rules, so the shipped skills still wait for everyone else, whose repos have reviewers and CI.
- **Specs change in the same commit as what they describe**: Why: a spec updated later often isn't, and `review` and `plan` hold work to specs that had drifted.
- **Follow-ups stay on the session's branch**: Why: you wanted a session's work in one PR.
- **Releasing stays yours**: Why: a release reaches everyone who installed the plugin.
- **A release here ends with the plugin update**: Why: the skills you run are the installed copy.

## Out of scope

- The shipped skills' own waits, which stay as they are.
- The repo's rules on how skills are written and checked, which `scripts/check.py` and `prompt-writer` carry.
