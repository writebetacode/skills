# Finding checker

The finding checker proves a review's findings in a fresh context before you see them, by running them where it can. A finding that doesn't hold never reaches you, and one that holds comes with its proof.

## Why

Whoever drafted a finding already reads the code as proving it. A second read that only judged the draft kept almost everything; a failing test, or a trace from scratch by someone who saw none of the drafting, settles what a re-read can't.

## What

`review` calls it once per review, after drafting, with every new or changed finding, whether the review is of a PR, of `build`'s branch or of changes you asked about. It gets only paths: the findings, the code as reviewed, and what the change was reviewed against. It works in a throwaway worktree of its own and changes nothing else.

## Decisions

- **A fresh agent, not the reviewer's own check**: Why: the reviewer reads the evidence as fitting what it drafted.
- **It proves, and drops only what it disproves**: Why: you go through every finding yourself, so its job is making sure each one is true; the note on withdrawing gives you the call on what's worth your time.
- **One run per review, one worktree**: Why: each worktree needs its own setup, so one per finding multiplies the cost for no better proof.
- **It never rewords a finding**: Why: the drafter's wording stands, and the checker only narrows or disproves.

## Acceptance criteria

- Each finding comes back proven (a run shows it), holds (traced, not run), narrowed to the part that holds, disproven, or unsure, with its evidence as commands and output or a `path:line` trace.
- It says whether each finding traces to this change, to something the change first exposes, or neither, and what breaks if it's left as is.
- A finding that breaks nothing gets a sentence on why it might be withdrawn.
- The reviewed checkout is unchanged afterwards, and its worktree is gone.

## Out of scope

- Wording, labels and examples, and findings a review drafted earlier and hasn't changed.
