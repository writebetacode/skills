# Plan

`plan` turns a request you've agreed on into specs, tickets and tasks before code exists, so `build` never has to guess.

## Why

Code written before you agree on what to build gets rewritten, and the next change needs each area's what and why in one place, readable in minutes.

## What

`plan` agrees the request with you, has one `research` run find what it needs, and writes a plan folder for `build` in your vault, which every worktree shares. With no vault, it stops and points you to `/wbc:setup`. A fresh spec checker reads the finished plan in place of your approval.

## Behaviour

- It agrees the request with you, one question at a time, and keeps it with the plan. A bug goes to `research` first, unless you bring its findings.
- It starts from the hubs and research in your vault that the request touches, hands what they say to a single `research` run covering every topic, and links the plan to its feature, repos and research.
- Each area the change touches, or whose spec it makes untrue, gets one spec: the file specifying that area today, started from the base's version. A new area's goes in the repo's spec folder, named like its specs.
- A spec is a short white paper of what the area does, why and how it behaves, in plain words, under about 600 words.
- Each MR gets a ticket (what, why, acceptance criteria) and tasks, one commit each, holding the how; each criterion sits under one task. Criteria come only from what the specs change.
- Where no test can fail first, a fixed criterion says so, like `specs ship (docs only: no new test)`.
- Tickets follow `ticket`'s templates or your tracker's recent ones, filed only when you ask.
- An upgrade the change needs gets its own task first, or its own MR when it reaches untouched code.
- Once specs, tickets and tasks are written, the checker reads them all once. `plan` fixes what it flags and settles what the request, research or code answers; only what none answers comes to you, one question at a time. You aren't walked through the specs.
- A revision restarts each spec it touches from the base's latest version, keeping the plan's changes, rewrites only uncommitted tasks, and is checked like a new plan.
- An unfinished plan carries on where it stopped.
- In a local-only repo, it works from the local default branch.

## Decisions

- **One living white-paper spec per area, in the repo's own spec folder**: Why: one place per area, kept true by every change and read in minutes. Not a second home beside the repo's own, which would split an area; not scenarios, which made specs test lists.
- **Tickets between specs and tasks, everything in the plan folder until `build` commits the specs**: Why: each MR gets its own what, why and criteria, and a build in another worktree sees the plan folder, not your branch.
- **The checker approves, not you, and checks once**: Why: you agree on the request up front, and a fresh first reader catches what a walk would; one run after everything is written costs half of checking specs and then tickets and tasks.
- **The agreed request is kept, and a change to a ticket or spec goes back through `plan`**: Why: specs say what each area does, not what was asked, and tickets and specs are what you agreed and the checker read.
- **Upgrades are tasks, never specs**: Why: a spec holds whatever versions you pick.
- **One `research` run per plan**: Why: each run reloads `research` and would look the vault up again after `plan` already has, and a plan's topics share most of what they read.
- **Fixed criteria where no test can fail**: Why: `build` must know when no failing test is possible, and commits specs only with a task; several no-behaviour criteria in one MR each name what they cover.
- **No plan for an upgrade on its own**: Why: it was a path of its own with no specs, none of your plans took it, and an upgrade too big for one PR is one you'd rather work out yourself.
- **No epics**: Why: a plan per feature does the same with one less layer.

## Out of scope

- Investigating bugs, and an upgrade on its own: `research` and `build` take one that fits a PR, and one too big for a PR is yours to work out.
- Speccing an area as it is, with no change to it.
- A walk through the specs, and a second checker run.
- Splitting an existing branch into planned PRs, and plans from before tickets or a kept request.

## Questions

- Over 600 words before. Cut it? → Cut, with related decisions grouped, but it still runs past 600: every decision that still holds stays, as agreed with the lean-skills request.
