# Research

`research` finds something out and reports it with citations, changing nothing. Something broken gets a proven cause and ways to fix it, in a findings file you hand to `plan` or `build`.

## Why

Before you decide, you need to know how things work here, not generic advice. When something breaks, a cause that only fits the evidence sends the fix to the wrong place.

## What

It answers from the code, docs, the web and connected tools, preferring the repo's patterns and pinned versions, and for a bug the repo's debug tools and related repos. `plan` hands it all of a plan's questions in one run, with what the vault already says, and `prompt-writer` its own, both already agreed.

## Decisions

- **Questions and bugs in one skill**: Why: both find something out, changing nothing, and each skill costs a description in every session.
- **Findings in the research folder, not the plan's**: Why: you hand them over by path, and a bug may need no plan.
- **The vault first, never the only place**: Why: notes say where to look; code and tools say what's true now, and the evidence wins.
- **Proof means the failure goes away with only the cause patched out**: Why: evidence that fits isn't proof.
- **Experiments in a throwaway worktree, deleted after**: Why: your checkout stays as it was.
- **Helpers only for parts too big, on the smallest model**: Why: they locate without judging, and a lookup on the session's top model wastes credits.

## Acceptance criteria

- A plain question gets a cited report: Request, Answer, Assumptions, Adjacent and Not found.
- An answer worth keeping becomes a research note in the vault, unless `plan` asked.
- A bug gets a folder with the failing path walked step by step, each step cited or marked assumed, and findings: cause, proof, confidence and ways to fix it, one recommended.
- A separate debug checker challenges the cause; without a repro the confidence is at most medium.
- Outside the repo and vault it only reads, redacts secrets and personal data, and never makes a branch.

## Out of scope

- Fixing anything, planning the fix or building it.
- Chasing a CI test that fails there but passes locally: `build` reports it.
