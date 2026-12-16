# Research

`research` finds something out and reports it with citations, changing nothing. Something broken gets a proven cause and ways to fix it, in a findings file you hand to `plan` or `build`.

## Why

Before you decide, you need to know how things work here, not generic advice. When something breaks, a cause that only fits the evidence sends the fix to the wrong place.

## What

It answers from the code, docs, the web and connected tools, preferring the repo's patterns and pinned versions, and for a bug the repo's debug tools and related repos. `plan` and `prompt-writer` hand it questions already agreed; `build` hands over a test that fails in CI but passes locally.

## Behaviour

- A plain question gets a cited report: the answer, assumptions, adjacent findings and what wasn't found.
- With a vault, it asks the vault first, as leads that never narrow the search; where evidence and a note disagree, the evidence wins and the note is corrected. An answer worth keeping becomes a research note, unless `plan` asked, which keeps the report with the plan.
- A request with several readings is agreed with you first, unless another skill did.
- A question only trying can answer gets an experiment in a throwaway worktree, each command and its output cited.
- Parts too big to read in one session go to helper agents on the smallest model available at low effort; research reads what each cites before relying on it.
- A bug gets a folder with the failing path walked step by step, each step cited or marked assumed, and findings anyone can follow: cause, proof, confidence and ways to fix it, one recommended.
- A separate debug checker, at medium effort, challenges the cause; its verdict sets the confidence, at most medium without a repro.
- Outside the repo and vault it only reads, redacts secrets and personal data, and never makes a branch.
- Asked by you, it replies with the findings' path and cause, suggesting `build` or `plan`.
- A test from `build` runs alone up to 50 times, then in the whole suite up to 5, and a failure is rerun at the PR's base. Other PRs' findings are leads, never the answer.

## Decisions

- **Questions and bugs in one skill**: Why: both find something out, changing nothing, and each skill costs a description in every session.
- **Findings in the research folder, not the plan's**: Why: you hand them over by path, and a bug may need no plan.
- **The vault first, never the only place**: Why: notes say where to look; code and tools say what's true now.
- **Proof means the failure goes away with only the cause patched out**: Why: evidence that fits isn't proof.
- **Experiments in a throwaway worktree, deleted after; a note only for an answer worth keeping, with a vault**: Why: your checkout stays as it was, and the vault is where an answer outlives the chat.
- **50 runs alone, then 5 of the suite**: Why: 50 catches a 1-in-20 flake with high odds; suite runs catch flakes that need other tests first.
- **A handed-over failure is rerun at the base**: Why: whether the PR caused it decides where the fix goes.
- **Helpers only for parts too big, on the smallest model**: Why: they locate without judging, and a lookup on the session's top model wastes credits.

## Out of scope

- Fixing anything, planning the fix or building it.

## Questions

- Over 600 words before. Cut it? → Yes, with the lean-skills request.
