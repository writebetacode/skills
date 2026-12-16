# Spec checker

A fresh agent reads a whole plan before any code is written, in place of your approval, so a gap, a clash or a task that adds a second way to do something turns up then, not when `build` runs into it.

## Why

A plan's writer reads what they meant and fills its gaps without noticing. Anything missed costs more later: a spec clash found in review, criteria no task meets, or a task rebuilding a helper the repo already has.

## What

`plan` runs it once, after the specs, tickets and tasks are all written. It gets the plan folder, the rules for each kind of file, and each repo the plan touches with its spec folders and related repos. It reports and changes nothing.

## Behaviour

- It flags a spec past a short white paper of what, why and behaviour, like how it's built or acceptance criteria.
- It flags a spec or task that breaks a rule in the repo's `CLAUDE.md`, `AGENTS.md` or `CONTRIBUTING.md`, citing it.
- It flags a clash, citing both sides: a spec contradicting another spec or draft, the same thing specified twice, or a term used two ways. The file a draft replaces is its old version, not a clash.
- It flags what's missing: anything in scope nothing describes, a term never defined, an open question that would block building.
- It flags a ticket that says how, a criterion tracing to no spec behaviour and not a fixed one, and a spec change with no criterion.
- It flags a criterion under no task, or under more than one.
- It searches past the paths tasks name, here and in related repos, and flags a task that adds what exists (reuse) or builds on a way the repo is moving off (pattern), dating each way from git history.
- It flags only what it can cite, never style or wording.

## Sketch

```text
Verdict: ready | gaps
1. <missing | doesn't belong | clash | unclear | reuse | pattern>: <file> <section>: <problem> [<rule, or path:line>] → <fix>
```

## Decisions

- **It sees none of the conversation**: Why: a checker that saw it would fill the gaps without noticing.
- **It stands in for your approval**: Why: you agreed on the request already; what only you can answer still reaches you.
- **One run over the whole plan**: Why: criteria trace to specs and tasks to criteria, so one read catches what two did, for half the cost. Not rerun after fixes: `plan` checks its own.
- **It searches past the paths tasks name**: Why: what a task would duplicate lives outside the files it names.
- **It only reports**: Why: it judges and never edits; its shell only reads git history.

## Out of scope

- Specs written outside `plan`, which `review` holds to the rules; other plans' drafts.
- A second run on tickets and tasks.

## Questions

- Over 600 words before. Cut it? → Yes, with the lean-skills request.
