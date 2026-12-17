`specs/<area>.md`: one per domain area (a skill, `payments`), named for it, never for a plan or change; every change to an area updates it. For people (the voice line applies), read in minutes without the conversation or research: why the area exists, what it does, the main decisions behind it, and what it must do. Tickets, tasks and PRs carry the rest. Never how it's built (components, code layout, interfaces, storage, tests, repos, upgrades: tasks). ✗ `LockoutService in auth/ stores the lock time in Redis` ✓ `A locked-out user sees when they can try again`. No links or ticket keys. Omit empty sections.

- Area with a spec: its base version, rewritten as today's truth to these rules (other sections, like Behaviour, Sketch or scenarios: fold their why into Why or a Decision and what must hold into Acceptance criteria; drop the rest); each overturned Decision → the new one and why. New area: only what this change defines.

````
# <Area>

<2–3 sentences: what, for whom, why.>

## Why

<The need: who has it, its cost today.>

## What

<The feature set; the areas and people it works with.>

## Decisions

- **<Topic>**: <decision>. Why: <reason>. Not <alternative>: <why>.

## Acceptance criteria

- <what the area must do, as someone using or calling it would check it>

## Out of scope

- <…; each behaviour this change removes>

## Questions

- <question raised> → <answer | Open: <assumption>>
````

- Under ~600 words.
- Decisions: the main ones, arbitrary or a later change could undo without knowing why. A bug's proven cause → the why of the Decision it shapes.
- Acceptance criteria: a handful, each observable, at the level a person would check the area by, never per edge case or test; they outlive the tickets that built it.
