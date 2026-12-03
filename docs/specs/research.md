# Research

`research` finds something out and reports it with citations, changing nothing. Something broken gets a proven cause and ways to fix it, in a findings file you hand to `plan` or `build`.

## Why

Before you decide, you need to know how things work here, not generic advice. When something breaks, a cause that only fits the evidence sends the fix to the wrong place.

## What

It answers from the code, docs, the web and connected tools, preferring the repo's patterns and the versions its lockfiles pin. For a bug, it also uses the repo's `## Debug tools` and `## Related repos` lists. With a vault, it asks `vault` what's already known first, and keeps the answers worth keeping there.

`plan` and `prompt-writer` hand it questions already agreed with you. `plan`'s include which specs an area has, in whatever folder the repo keeps them (`docs/specs`, `docs/superpowers/specs` and so on), and what the code already has that tasks should reuse. `build` hands over a test that fails in CI but passes locally.

## Behaviour

- A plain question gets a cited report in the chat: the answer, assumptions, adjacent findings and what wasn't found.
- With a vault, it asks the vault first. The hubs and records for the names in the question say which files, tools and threads earlier work pointed to, and what was already decided. That never narrows the search: it still looks at everything it can reach, and answers from all of it.
- When fresh evidence and a note disagree, the evidence wins and the note is corrected.
- With a vault, an answer worth keeping also becomes a research note, linked to its hubs and its day, and those hubs get what's now known. Asked by `plan`, the report goes back to `plan`, which keeps it with the plan.
- A request with several readings gets agreed with you first, unless another skill already did.
- A question that only trying can answer gets an experiment. Its report cites each command and what it printed.
- A bug gets a folder with the failing path walked step by step, each step cited or marked assumed, plus findings anyone can follow: the cause, its proof and confidence, and ways to fix it, one recommended.
- A separate debug checker agent challenges each cause. Its verdict sets the confidence, at most medium for one that won't reproduce. Research checks the gaps it names, asks it once more only when those checks changed the evidence, and drops a cause it rejects.
- Outside the repo and your vault it only reads, it redacts secrets and personal data, and never makes a branch.
- Asked by you, it replies with the findings' path and cause, suggesting `build` for a fix that fits one PR with nothing left to decide, or `plan` otherwise.
- A test from `build` runs alone up to 50 times. If it never fails, it runs in the whole suite, in CI's order, up to 5 times. A failure is rerun at the PR's base to tell whether the PR caused it. Other PRs' findings for that test are leads, never the answer.
- If a handed-over test never fails here, it looks for a difference between CI and your machine.

## Decisions

- **Questions and bugs**: one skill, outside `plan`, which only plans. Why: both find something out and report it, changing nothing, and each skill costs a description in every session.
- **Findings folder**: the vault's research folder, or `.ai/research/<name>/` in the main checkout without a vault, not the plan folder. Why: you hand findings over by path, and a bug may need no plan.
- **Plain questions**: a note only with a vault, and only for an answer worth keeping. Why: the report is the answer, and the vault is where an answer outlives the chat. Without a vault there's nowhere it would be found again.
- **The vault first, never the only place**: Why: notes say where to look and what was decided, while code and tools say what's true now.
- **Experiments and proofs**: in a throwaway worktree, deleted after. Why: some answers show up only when you try; your checkout stays as it was, and a prototype is built to answer, not to ship.
- **Proof**: the failure goes away with only the cause patched out. Why: evidence that fits isn't proof.
- **Flaky test runs**: 50 alone, then 5 of the suite. Why: 50 catches a 1-in-20 flake with high odds and is quick for one test. Suite runs catch flakes that need other tests first.
- **A handed-over failure**: rerun at the PR's base. Why: whether the PR caused it decides where the fix goes.
- **Helper agents**: only for separate parts of a question or bug too big to read in one session, and research reads what each cites before relying on it. Why: each handoff loses context, and helpers find code without judging it. Not one helper per lead: research connects what the leads show.

## Out of scope

- Fixing anything, planning the fix or building it.

## Questions

- This spec runs over 600 words. Cut it? → No. Every line is a behaviour or a Decision made on purpose.
