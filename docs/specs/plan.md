# Plan

`plan` turns a request you've agreed on into specs, tickets and tasks before code exists, so `build` never has to guess.

## Why

Code written before you agree on what to build gets rewritten, and the next change needs each area's what and why in one place, readable in minutes.

## What

`plan` agrees the request with you, has one `research` run find what it needs, and writes a plan folder for `build` in your vault, which every worktree shares. With no vault, it stops and points you to `/wbc:setup`. A fresh spec checker reads the finished plan in place of your approval.

## Decisions

- **One living spec per area, in the repo's own spec folder**: Why: one place per area, kept true by every change. Not a second home beside the repo's own, which would split an area.
- **A spec holds why the area exists, what it does, its main decisions and its acceptance criteria, for people to read**: Why: people read specs to learn why an area is the way it is; a line per behaviour turned specs into test lists that tickets, tests and PRs already carry, and specs grew longer than the code changes they described. The acceptance criteria stay, so what an area must do outlives the tickets that built it.
- **Tickets between specs and tasks, everything in the plan folder until `build` commits the specs**: Why: each MR gets its own what, why and criteria, and a build in another worktree sees the plan folder, not your branch.
- **The checker approves, not you, and checks once**: Why: you agree on the request up front, and a fresh first reader catches what a walk would.
- **The agreed request is kept, and a change to a ticket or spec goes back through `plan`**: Why: specs say what each area does, not what was asked.
- **One `research` run per plan, and upgrades are tasks, never specs**: Why: a plan's topics share most of what they read, and a spec holds whatever versions you pick.
- **Fixed criteria where no test can fail**: Why: `build` must know when no failing test is possible.
- **No epics, and no plan for an upgrade on its own**: Why: a plan per feature does the same with one less layer, and an upgrade too big for one PR is one you'd rather work out yourself.

## Acceptance criteria

- The request is agreed with you, one question at a time, and kept with the plan; a bug goes to `research` first unless you bring its findings.
- Each area the change touches, or whose spec it makes untrue, gets one spec under about 600 words with Why, What, Decisions and Acceptance criteria, started from the base's version.
- Each MR gets a ticket (what, why, acceptance criteria) and tasks, one commit each, each criterion under exactly one task; criteria come only from what the specs change.
- The checker reads everything once; `plan` fixes what it flags and brings you only what nothing else answers, one question at a time.
- A revision restarts each spec it touches from the base's latest version and is checked like a new plan; an unfinished plan carries on where it stopped.

## Out of scope

- Investigating bugs, and an upgrade on its own.
- Speccing an area as it is, with no change to it.
- A walk through the specs, and a second checker run.
- A spec's Behaviour and Sketch sections: tickets, tasks and PRs carry that detail.
