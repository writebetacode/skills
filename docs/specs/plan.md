# Plan

`plan` turns a request you've agreed on into specs, tickets and tasks before code exists, so `build` never has to guess.

## Why

Code written before you agree on what to build gets rewritten. The next change needs each area's what and why in one place, readable in minutes. Once the request is agreed, walking you through every spec mostly asked you to approve what a careful check had already confirmed.

## What

`plan` talks a request through with you, has `research` find what it needs, and writes a plan folder for `build`, shared by every worktree, in your vault or, without one, the repo's `.ai/` folder. A separate spec checker confirms the specs, then the tickets and tasks, in place of your approval.

## Behaviour

- It agrees on the request with you, one question at a time. A bug goes to `research` first, unless you bring its findings.
- It keeps the request as agreed with the plan, so the why survives.
- With a vault, it starts from the hubs for the repos, features and topics the request touches, and from the plans and research already linked there.
- With a vault, the plan is linked to its feature, its repos and the research it rests on.
- Each area the change touches, or whose spec it makes untrue, gets one spec: the file specifying that area today, whatever its name.
- A new area's spec goes in the folder with the most specs, named like them, else `docs/specs/`.
- In a local-only repo with no `origin` remote, it starts each existing spec from the local default branch, treats an area in a repo with no commits yet as a new spec, and diffs a branch split against the local default branch.
- A spec is a short white paper of what the area does, why, and how it behaves, in `voice`'s plain words. Older ones get rewritten that way when they next change.
- The spec checker reads the specs once they're written. `plan` fixes what it flags and settles what the request, the research or the code answers. Only what none of those answers comes to you, one question at a time, and the specs are approved once nothing's left open. You aren't walked through them.
- The checker reads the tickets and tasks once they're written too, confirming they match the specs, and `plan` settles its findings the same way.
- Each MR gets a ticket (what, why, acceptance criteria) and tasks, one commit each, holding the how. Each criterion sits under one task.
- Criteria come only from what the specs change (a removal only when Out of scope names it), never from rewording or slimming.
- When several tasks in one MR carry the fixed criterion `suite passes (no behaviour change: no new test)`, each gets its own, starting with what it covers. One alone keeps it plain.
- Tickets follow `ticket`'s templates, or your tracker's recent ones, in `voice`'s words too, filed only when you ask.
- An upgrade the change needs gets its own task first, or its own MR if its breaking changes reach untouched code.
- Speccing an area as it is writes what it does now and why, without criteria.
- Splitting a branch plans pieces that each ship alone, carrying its code. The branch is never touched.
- A revision restarts each spec it touches from the base's latest version, keeping the plan's changes, and rewrites only uncommitted tasks. The checker reads what it changed, as with a new plan.
- A plan with tasks but no tickets gets tickets on revision.
- A plan left unfinished, or one `build` hands back as unapproved, carries on where it stopped.

## Decisions

- **One living spec per area, in the repo's own spec folder**: Why: one place per area, kept true by every change. A second home beside the repo's own, like `docs/superpowers/specs/`, would split an area.
- **White-paper specs**: Why: read in minutes, a spec stays the 10,000-foot view. Not scenarios: they made specs test lists.
- **Tickets between specs and tasks**: Why: each MR gets its own what, why and criteria, which a reviewer follows commit by commit.
- **Specs stay in the plan folder until `build` commits them**: Why: a build in another worktree sees the plan folder, not your branch.
- **The checker approves the specs, not you**: Why: you agree on the request up front, and the checker reads the plan fresh, as its first reader, so a walk afterwards only asked you to approve what it had confirmed. What it raises that only you can answer still comes to you. Not a walk kept for big plans: the request is where your say belongs.
- **A change to a ticket or spec goes back through `plan`**: Why: they're what you agreed on and the checker read.
- **Upgrades are tasks, never specs**, even when the whole request is one. A split's bump is redone, not carried over. Why: a spec holds whatever versions you pick, and lockfile changes rarely apply once the base moves.
- **Fixed criteria where no test can fail**, like `specs ship (docs only: no new test)`, so specs can ship alone. Why: `build` must know when no failing test is possible, and commits specs only with a task. Several tasks with the no-behaviour criterion in one MR each need their own, so each then names what it covers. Not on a lone one: tickets already written stay valid.
- **The agreed request is kept with the plan**: Why: specs say what each area does and why, not what was asked, and a revision or a later session needs the request itself.
- **No epics**: Why: a plan per feature does the same with one less layer.

## Out of scope

- Investigating bugs; how `build` commits specs and carries a split's code.
- An upgrade that fits one PR: `build` takes it.
- A walk through the specs for your approval.

## Questions

- This spec runs over 600 words. Cut it? → No. Every line is a behaviour or a Decision made on purpose.
