# Review

`review` reviews a pull or merge request, or local changes, as a careful teammate would: a fresh agent drafts the findings, a second proves each, and you go through them before anything posts.

## Why

A rushed review misses breaks outside the diff; a bossy one wastes the author's time; one you can't trust has you rechecking every finding. In a study of one AI reviewer, authors rejected 56% of its comments, so each extra finding costs more than it looks.

## What

GitHub and GitLab PRs at their head, or local changes, as `build` asks before a PR opens. Short rules say what a good review looks for and how comments read; the drafting agent decides how to apply them. Findings go in a review file in your vault, and post only when you say so.

## Decisions

- **A fresh agent drafts every review, from rules rather than a checklist**: Why: your session keeps only the findings, and a re-review can't be steered by old findings it never sees.
- **The drafter raises only clearly real problems**: a break, a security hole, an unmet criterion, code no longer matching a spec, a gap in tests for what changed, a convention the repo writes down, or a change the PR's purpose doesn't call for. Never a guess with no path to it, a preference or a linter's rule. Why: each false positive costs you a walk step and your trust in the rest.
- **A second agent proves each finding, and the drafter's wording stands**: Why: a drafter reads evidence as fitting its own claims.
- **What blocks**: broken behaviour, security, breakage elsewhere, an unmet criterion, or code no longer matching a spec, asking which should change. Why: the criteria are what the PR agreed to do, and a stale spec misleads the next plan.
- **How findings read**: asking, never telling, each with its own context, thread replies as plain follow-ups, a short verdict on top. Why: a review should start a conversation.
- **You decide**: nothing is withdrawn for you, a withdrawn finding stays withdrawn, and the walk shows each comment as it would post. Why: nothing posts you haven't read.
- **A re-review never undoes what you did**: a repeated finding keeps its number, your wording and what was posted, a withdrawn one stays withdrawn, and one the code fixed moves to Resolved. Why: you edit and withdraw findings in the file, and posted comments carry their number.
- **No hub line when a reviewed PR merges**: Why: your host already keeps that history.
- **Filed away, never deleted**: Why: the file is the only record of what was raised and why.

## Acceptance criteria

- On a seeded diff with one real bug and clean, ordinary code around it, the review raises the bug and nothing about the clean code.
- Every finding that reaches you was proven or traced by the second agent; disproven ones are gone.
- Each finding asks one plain question, with the context the author lacks.
- The review file opens with the PR's goal, whether it meets it, and approve, comment only or request changes; none of that posts.
- A re-review keeps a repeated finding's number and your wording, moves one the code fixed to Resolved, and never brings back one you withdrew.
- "Post it" sends every entry you haven't withdrawn and resolves your threads the code fixed; it approves or requests changes only when you say so.
- A local review writes no file and posts nothing.

## Out of scope

- Worktrees for related repos, and your session drafting reviews.
- Findings that are a guess, a preference or a linter's rule.
- A hub line for a merged PR.
