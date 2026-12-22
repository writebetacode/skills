# Research

`research` finds something out and reports it with citations, changing nothing. You ask it how something works here, which pattern to follow, which versions are in use or whether an approach would work, and it answers with a cited report. Or you hand it something broken, like a bug, an error, a failing test, an incident or an alert, and it tracks down the cause: a proven one, or the likeliest one with an honest confidence, written up as findings with ways to fix it that you hand to `plan` or `build`.

It works for you directly; for `plan`, which hands it every question a plan raises in one run along with what your vault already says; and for `prompt-writer`, which asks it about conventions it's missing. Both callers hand over a request they've already agreed with you, so it doesn't ask again. It works with your knowledge vault, which it reads first and saves to; the debug checker, which challenges any cause it claims; and the debug tools and related repos you list through setup, which tell it what it can read while chasing a bug.

## Why it exists

Before you decide, you need to know how things work here, not generic advice. Advice written for another codebase, or for a version you're not on, steers you toward a pattern your repo doesn't use or an API you don't have.

When something breaks, the costly mistake is a cause that only fits the evidence. A plausible story sends the fix to the wrong place, the bug comes back, and the real cause has had longer to do damage. `research` exists to tell a cause that fits from one that's proven, and to say plainly which one it has.

Questions and bugs share one skill because both find something out and change nothing, and every skill costs a description in every session. They used to live inside `plan`, which made one skill do three jobs; moving them here let `plan` only plan.

## Answering a question

It answers from the code, docs, the web and connected tools. The repo's own patterns beat generic best practice, and where the repo does the same thing two ways, it reports both instead of picking one for you. It reads docs for the versions actually in use and puts what newer versions change under adjacent findings, so an answer never quietly assumes an upgrade.

The report always has the same parts: the request (as agreed or as given, saying which), the answer, the assumptions it made with the reason for each, adjacent findings worth knowing, and what it couldn't find with what it tried. Every claim cites a file and line, a URL, or a command and its output, so you can check any of it. The not-found list shows how hard it looked, so a gap reads as a gap and not as silence.

When reading can't settle a question (will this library swap break anything, which of two approaches is smaller), it tries it in a throwaway copy of the repo, then removes the copy and stops everything it started. Some answers only show up when you try, and a prototype built to answer a question was never meant to ship.

A request with more than one reading is agreed with you before it looks anything up, unless whoever called it already did that.

## What your vault already knows

With a vault, it looks there first. Notes say where earlier work looked and what was decided. They're where to start, never where to stop, because a note can be stale while the code and tools say what's true now. Where fresh evidence disagrees with a note, the evidence wins, and the fact that changed goes back into the vault. When `plan` calls, it skips its own lookup, since `plan` has already looked and handed over what the notes say.

An answer worth keeping becomes a research note in the vault, because that's where an answer outlives the chat and turns up the next time someone asks. Its citations name the repo, the file and the thing pointed at, not a line number, since lines drift and the vault spans repos. A note that replaces an earlier one marks the old one as replaced and never deletes it. When `plan` asked, there's no note: the plan keeps the report with itself, and `plan` goes on in the same turn, since Haiku otherwise took the report for its whole reply and stopped the plan there.

## Tracking down something broken

A bug gets its own folder in your vault's research area; with no vault set, it stops and points you to setup. The folder holds a walk of the failing path from input to symptom, one step per line, each citing the code it read or marked as assumed, and a note for each possible cause, ruled in or out with its evidence. Assumed steps get looked at first, because that's where a wrong cause hides.

A cause counts as proven only when the repro fails, then passes with only that cause patched out. Evidence that fits isn't proof, since plenty of causes fit. When the failure can't be reproduced, it can still name the likeliest cause, but never above medium confidence. It also finds out where the cause lives, a commit or your uncommitted work, from what git says about the cause's lines, and the findings and its reply both say it, since that tells you whether anything shipped has it. Told only to say it, a run that copied the files by hand never looked, so it never knew, and the reply left it out.

Then a fresh debug checker, which saw none of the investigation, tries to break the claim, and its verdict sets the confidence within that cap. Whoever found a cause has already read the evidence as fitting it, so the second look comes from someone who hasn't. `research` checks the gaps the checker names where it can, asks it once more only if those checks changed the evidence, and lists the rest as not checked. A rejected cause sends it on to the next one, or the findings say none holds.

The findings are written for someone who saw none of this. They give the problem and how to reproduce it; a timeline and the impact, for incidents; what was checked and what it showed; what the evidence means; the likely cause with its proof and confidence; what was ruled out and why; ways to fix it with their trade-offs, one recommended; and what wasn't checked. They call the cause a starting point, not a verdict. The repro and proof stay in the folder, and the vault's notes on the areas involved gain the cause with its confidence.

Findings live in the research folder, not in a plan's, because you hand them over by path and a bug may need no plan at all. When you asked, the reply suggests `build` if the fix fits one pull request with nothing left to decide, and `plan` otherwise.

It asks you only what nothing it can reach would answer. It reads the logs, error trackers and databases you've listed for it, and redacts secrets and personal data from everything it writes.

The throwaway copy a proof runs in is made by a shared command, and when the bug lives in your uncommitted work, the copy carries that work, staged, unstaged and new files alike, without touching your checkout. Made by hand, copies missed staged changes or new files, and some ways of making one moved or committed your work.

## What it promises

- It changes nothing but its own bug folder and your vault. Your checkout stays as it was, it never makes a branch, and everywhere else (services, databases, tickets, shared branches) it only reads.
- Every claim is cited.
- A cause it calls proven was shown to be the cause, and one it couldn't reproduce is never above medium confidence.
- What it couldn't find or check is said, never left out.

## What it leaves out

It doesn't fix anything, plan the fix or build it: the findings hand that on. It doesn't chase a test that fails in CI but passes locally, which `build` reports with its log instead. Proving a flaky test took dozens of runs in the middle of landing a pull request, holding up the very work it was meant to serve.
