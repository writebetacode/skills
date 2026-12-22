# Finding checker

The finding checker is the agent `review` hands its findings to before you see any of them. It tests each new or changed finding from scratch, running a test, a repro or a build where that settles it and tracing the code where it doesn't, and reports whether the finding holds. `review` drops what it disproves, narrows what only partly holds, and keeps the rest with the proof attached, so every finding you go through has been checked by someone who didn't write it.

It serves every kind of review: a PR you're reviewing, `build`'s review of a whole branch before its PR opens, and local changes you asked about. Only `review` calls it.

## Why it exists

Whoever drafts a finding already reads the code as proving it. Left to check its own work, a reviewer finds that its evidence fits, and a wrong finding reaches you sounding as sure as a right one. Each one costs you a step in the walk and, if it posts, costs the author's time and their trust in the rest; authors already reject most AI review comments. You kept asking for a deeper look at each finding before you'd post it.

A failing test, or a trace by someone who saw none of the drafting, settles what another read of the same draft can't.

## How it came to be

It's the second try at a separate check. The first, a review checker, judged each draft without proving it, keeping or cutting. Across seven real `build` tasks it kept 20 of 22 findings, at twice the time and tokens, mostly trimming borderline ones the drafter had been told to raise unfiltered. So it was folded into a single review pass that checked its own work. That pass still read the evidence as fitting what it had drafted, so a separate check came back with a different job: prove, don't judge. Only what it disproves is dropped, and whether a true finding is worth raising is left to you.

## The choices that shape it

It's a fresh agent given only paths: the findings, each numbered with the line it cites and its claim; the code as reviewed; the commit the change is measured from; any uncommitted work; and what the change was held to, like the ticket, specs, tasks or request. For a PR's thread, the claim it tests is what the thread says about the code. It never sees the conversation or how a finding was drafted: whatever reasoning a finding carries is the claim under test, not evidence for it. It's an agent rather than a step in `review` only because it needs that fresh context. If no fresh agent can be started, `review` does the checker's job itself, by the same instructions.

Running beats reading. Where a test, repro or build would settle a finding, it runs one; otherwise it traces from the code through each caller, input and path the finding names. Each verdict comes with its evidence, the command and its output or the trace line by line, so you can trust a finding without redoing the work.

Each finding comes back one of five ways: proven, when a run shows it; holds, traced but not run; narrowed, when only part holds, saying which part; disproven; or unsure. Unsure is never rounded up or down. When in doubt the finding stays and you see it, since dropping a real problem costs more than reading one you then withdraw.

A finding that doesn't trace to the change is disproven. It has to reach the change itself, from its base to the reviewed commit plus any uncommitted work, or something the change first exposes, like an older function it starts calling with new input. A review is of this change, and a problem that was already there isn't this author's to fix here, but callers meet what a change first exposes for the first time in it, whoever wrote it.

It says what breaks if each finding is left as is, and for whom. When nothing does, it adds one sentence on why the finding might be withdrawn: the context you need to make that call in the walk. It never makes the call itself.

It never rewords a finding or adds one. The drafter's wording stands, and the checker only narrows or disproves. A pass that went back over proven findings was tried, and mostly reworded them to the rules the drafter had already followed.

All of a review's findings go to one checker, which does its runs in one throwaway worktree of the reviewed code, with the uncommitted work applied so it tests exactly what was reviewed. One per finding would set up the repo and its dependencies again for each, multiplying the cost for no better proof.

Proving means writing tests, so it writes only in that throwaway copy: your checkout, or the copy of the PR `review` reads from, stays as it was. When it's done it removes its copy and stops every process it started.

It only sees new or changed findings. One a re-review carries over unchanged was proved when it was new, and you may have edited it since.

Where running something settles a finding, it runs in one throwaway copy of the checkout carrying the change's uncommitted and new files, made by the same shared command `research` uses, so neither ever touches the work under review.

## Promises

- Every verdict comes with evidence you can check: a command and its output, or a trace through the code.
- It never changes the code under review, and leaves no copy or process behind.
- It never rewords or adds a finding, and never decides one isn't worth raising.
- What it can't settle stays unsure, never a guess either way.

## What it leaves out

Wording, labels and examples are the drafter's. Whether a true finding is worth raising is yours, in the walk. Findings drafted earlier and unchanged since don't come back to it.
