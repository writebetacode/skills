# Spec checker

A fresh agent reads a whole plan before any code is written, in place of your approval, so a gap, a clash or a task that adds a second way to do something turns up then, not when `build` runs into it.

## Why

A plan's writer reads what they meant and fills its gaps without noticing. Anything missed costs more later: a spec clash found in review, criteria no task meets, or a task rebuilding a helper the repo already has.

## What

`plan` runs it once, after the specs, tickets and tasks are all written. It gets the plan folder, the rules for each kind of file, and each repo the plan touches with its spec folders and related repos. It reports and changes nothing.

## Decisions

- **It sees none of the conversation**: Why: a checker that saw it would fill the gaps without noticing.
- **It stands in for your approval**: Why: you agreed on the request already; what only you can answer still reaches you.
- **One run over the whole plan**: Why: criteria trace to specs and tasks to criteria, so one read catches what two did, for half the cost. Not rerun after fixes: `plan` checks its own.
- **It searches past the paths tasks name**: Why: what a task would duplicate lives outside the files it names.
- **It flags only what it can cite, never style or wording**: Why: a finding you can't check costs more than it saves.

## Acceptance criteria

- It replies `ready` or `gaps`, each finding typed missing, doesn't belong, clash, unclear, reuse or pattern, citing the file and the rule or `path:line`, with a fix.
- A spec carrying how it's built, a Behaviour list or a Sketch is flagged as not belonging.
- A spec or task breaking a rule in the repo's `CLAUDE.md`, `AGENTS.md` or `CONTRIBUTING.md` is flagged, citing it.
- A ticket criterion tracing to no spec criterion that isn't a fixed one, a spec change with no criterion, and a criterion under no task or several are flagged.
- A task adding what the repo already has, or building on a way the repo is moving off, is flagged.

## Out of scope

- Specs written outside `plan`, which `review` holds to the rules; other plans' drafts.
- A second run on tickets and tasks.
