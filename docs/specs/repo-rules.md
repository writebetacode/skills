# This repo's rules

Agents working in this repo follow a few rules of its own, on top of what the shipped skills do. They let an agreed request run through to its merge without a go at each step, keep every spec true as the skills change, test a skill change against its eval cases, and keep your installed plugin current after a release. They're for whoever maintains this repo, and change nothing for people who install the plugin.

## Why

This repo is built by agents end to end, and every go the skills waited for got the same answer. Specs drifted from the skills they describe when changes skipped them. A cut to a skill could drop something it was doing with nothing to show it. After each release, the installed plugin also stayed a version behind until it was updated by hand.

## What

The rules live in the repo's `AGENTS.md`, which every session here reads. Where one of them and a skill's own wait differ, the repo's rule wins here.

## Decisions

- **No go between agreeing and merging, in this repo only**: Why: every go was answered the same way. The shipped skills still wait for everyone else, whose repos have reviewers and CI.
- **Specs change in the same commit as what they describe**: Why: a spec updated later often isn't, and `review` and `plan` hold work to specs that had drifted.
- **A skill change runs that skill's eval cases first, on the cheapest model, under a cost cap**: Why: a cut stays only if what the skill is for still happens, and a run that cost dollars and hours drove you off evals before. Opus runs only when deciding a cut needs it.
- **Follow-ups stay on the session's branch**: Why: you wanted a session's work in one PR.
- **Releasing stays yours**: Why: a release reaches everyone who installed the plugin.
- **A release here ends with the plugin update**: Why: the skills you run are the installed copy.

## Acceptance criteria

- Once a request is agreed through `same-page`, `build` commits each task, opens the PR, merges it, then prunes the branches and archives the plan, coming back only for a question only you can answer, drift from what was agreed, or a finding the agent disagrees with.
- A failing step still stops where its skill says.
- A change to what a skill, agent, script or repo rule does updates its spec in the same commit.
- A change to a skill with eval cases runs `claude plugin eval --tag <skill>` on Haiku with `--max-cost-usd` before its commit.
- A cut to a skill stays only if its eval cases pass at least as often as before it.
- New work starts on its own branch, cut with `bin/new-branch.sh`.
- Nothing starts a release but you; after one, the installed plugin is updated, re-imported into `agy` if it's there, and you're told a restart loads it.

## Out of scope

- The shipped skills' own waits, which stay as they are.
- The repo's rules on how skills are written and checked, which `scripts/check.py` and `prompt-writer` carry.
