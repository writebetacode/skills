# This repo's rules

Agents working in this repo follow a few rules of its own, on top of what the shipped skills do. They let an agreed request run through to its merge without a go at each step, and keep your installed plugin current after a release. They're for whoever maintains this repo, and change nothing for people who install the plugin.

## Why

This repo is built by agents end to end, and every go the skills waited for got the same answer. The waits protect repos with reviewers and work in progress, and here they only added replies. After each release, the installed plugin also stayed a version behind until it was updated by hand.

## What

The rules live in the repo's `AGENTS.md`, which every session here reads. They change how `plan`, `build`, `pr` and `tune-skills` run in this repo, and when new work gets its own branch. Where one of them and a skill's own wait differ, the repo's rule wins here.

## Behaviour

- Once a request is agreed up front through `same-page`, the skills carry it through without waiting for a go. `build` commits each task, opens the PR, merges it, then prunes the branches and archives the plan.
- They come back to you only for what puts you off the same page: a question only you can answer, work that drifts from what was agreed, or a checker's or reviewer's finding the agent disagrees with.
- A step that fails still stops where its skill says, like failed checks or a refused merge. Only the waits for a go are gone.
- Findings `build`'s end review marks as possibly worth withdrawing are left unfixed and named in the final reply, without stopping, since none is one the agent disagrees with.
- New work starts on its own branch, but follow-up work you ask for in the same session stays on that session's branch until it merges, unless you ask for its own.
- Nothing starts a release but you.
- After a release here, your installed plugin is updated in Claude Code, and re-imported into `agy` if `agy` is installed, and you're told a restart loads it.

## Decisions

- **No go between agreeing and merging, in this repo only**: Why: the repo is built by agents end to end, and every go was answered the same way. The rule sits in the repo's own rules, not in the skills, so the shipped skills still wait for everyone else, whose repos have reviewers and CI a merge should wait for.
- **Follow-ups stay on the session's branch**: Why: a second fix asked for in the same session went onto a new branch and worktree, and you wanted it all in one.
- **Releasing stays yours**: Why: a release is what reaches everyone who installed the plugin, so you choose when.
- **A release here ends with the plugin update**: Why: the skills you run are the installed copy, and updating both Claude Code and `agy` (when installed) keeps them current right after every release.

## Out of scope

- The shipped skills' own waits, which stay as they are.
- The repo's other rules, on how skills are written, checked and documented.
