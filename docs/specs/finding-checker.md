# Finding checker

The finding checker proves a review's findings in a fresh context before you see them, by running them where it can. A finding that doesn't hold never reaches you, and one that holds comes with its proof.

## Why

Whoever drafted a finding already reads the code as proving it. You kept asking for a deeper look at each finding before you'd post it, and a second read that only judged the draft kept almost everything. A failing test, or a trace from scratch by someone who saw none of the drafting, settles what a re-read can't.

## What

`review` calls it once per review, after drafting, with every new or changed finding, whether the review is of a PR, of `build`'s branch or of changes you asked about. It gets only paths: the findings, the code as reviewed, and what the change was reviewed against, such as the ticket, specs, tasks or request. It works in a throwaway worktree of its own, removes it when done, and changes nothing else.

## Behaviour

- It traces each finding from the code itself, checking the cited code is there and the claim holds.
- Where running settles a claim, it writes a failing test or a repro in its throwaway worktree, at the reviewed code with any uncommitted changes applied, and records what it ran and what came out.
- It says whether each finding traces to this change or to something the change first exposes.
- Each finding comes back proven (a run shows it), holding (traced but not run), narrowed to the part that holds, disproven, or unsure when it can't settle it, with its evidence.
- It says whether leaving each finding as is would break anything, and for one that breaks nothing, gives a sentence on why it might be withdrawn.
- An unsure finding stays: the review keeps it.
- It never rewrites a finding's wording: the drafter's stands, and the checker only narrows or disproves.

## Sketch

```text
1. proven | holds | narrowed | disproven | unsure: <evidence: command and output, or the trace>
   narrowed to: <the claim that holds>
   traces to: this change | first exposed | neither
   breaks: <what, or nothing>
   possibly withdraw: <why, when nothing breaks>
```

## Decisions

- **A fresh agent, not the reviewer's own check**: Why: the reviewer reads the evidence as fitting what it drafted. Not the old review checker, which judged drafts without proving them and kept almost every one.
- **It proves, and drops only what it disproves**: Why: you go through every finding yourself, so its job is making sure each one is true, not deciding what's worth your time. The note on withdrawing gives you that call.
- **One run per review, one worktree**: Why: each worktree needs its own setup and dependencies, so one per finding multiplies the cost for no better proof.
- **Its own throwaway worktree**: Why: proving means writing tests, and the reviewed code, your checkout or the PR's worktree, must stay as it was.

## Out of scope

- Wording, labels and examples: the drafter's, and no one goes back over them.
- Findings a review drafted earlier and hasn't changed: they were proved when they were new.
