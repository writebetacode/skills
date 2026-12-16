# Review

`review` reviews a pull or merge request, or local changes, as a careful teammate would: a fresh agent drafts the findings, a second proves each, and you go through them before anything posts.

## Why

A rushed review misses breaks outside the diff; a bossy one wastes the author's time; one you can't trust has you rechecking every finding. Reviewing in your own session also fills it with code you never need again.

## What

GitHub and GitLab PRs at their head, or local changes, as `build` asks before a PR opens. Short rules say what a good review looks for and how comments read; the drafting agent decides how to apply them. Findings go in a review file in your vault, and post only when you say so.

## Behaviour

- A fresh agent drafts every review, re-reviews included, never seeing earlier findings. It decides how deep to trace, how far into related repos and whether to split a large change, and lists what it couldn't check.
- It checks each acceptance criterion against the code, specs the PR touches against `plan`'s bar, breakage, security, conventions, tests, and changes the PR's purpose doesn't call for.
- A finding blocks only for broken behaviour, security, breakage elsewhere, an unmet criterion or a spec the code no longer matches. Praise, preferences and linter rules are never raised.
- Each finding asks one plain question, with the context the author lacks and an example when code helps.
- A second fresh agent proves every new or changed finding, running a test where it can: disproven ones go, overstated ones are narrowed.
- A nit stays, with a sentence on why it might be withdrawn; only you withdraw, and a withdrawn finding never returns.
- Every open thread gets an entry saying where it stands, with a reply ready or nothing to add.
- The file opens with the PR's goal, whether it meets it, and approve, comment only or request changes. None of that posts.
- After a review you start, it walks you through each entry that would post, keep, edit or withdraw. A review another skill runs doesn't walk.
- A re-review keeps a repeated finding's number and your wording; one the code fixed moves to Resolved.
- "Post it" sends every entry you haven't withdrawn, re-reviewing first if the PR changed, and resolves your threads the code fixed. It approves or requests changes only when you say so.
- Related repos are read at their default branch from their own checkouts, or a shallow clone when there's none, with no worktree of their own.
- A merged or closed PR's review file moves to merged or closed, and its worktree goes.
- A local review writes no file and posts nothing.

## Decisions

- **A fresh agent drafts every review, from rules rather than a checklist**: Why: your session keeps only the findings, a re-review can't be steered by old findings it never sees, and the rules say what must hold while the drafter chooses how. The feature's hub is read first, never the old findings.
- **A second agent proves each finding, and the drafter's wording stands**: Why: a drafter reads evidence as fitting its own claims, and each false positive costs you a walk step. The checker narrows what's overstated, never dropping it; a third pass in your session mostly reworded what the drafter wrote to the same rules, and loaded those rules into your session on every review.
- **Both agents at medium effort on your session's model**: Why: the proof and your walk carry the depth; no model is named, since the skills run under several harnesses.
- **What blocks**: an unmet criterion, or code no longer matching a spec, asking which should change, either fix clearing it. Why: a stale spec misleads the next plan, and the criteria are what the PR agreed to do. Specs from anywhere meet `plan`'s bar, non-blocking, found by area, not path.
- **What counts**: agreement with a spec, ticket or test isn't proof; what a PR first exposes counts as new; every name is followed into related repos; unintended changes always count. Why: each can hide a real break, and a stray edit is only ever caught in review.
- **How findings read**: asking, never telling, each with its own context, thread replies as plain follow-ups, a short verdict on top. Why: a review should start a conversation, and the author knows their change, not your trace.
- **You decide**: nothing is withdrawn for you, a withdrawn finding stays withdrawn, and the walk shows each comment as it would post, but not in another skill's run. "Post it" carries on when a re-review changes nothing. Why: nothing posts you haven't read, and the same go shouldn't be asked twice.
- **Threads**: every open thread gets an entry; yours are resolved when the code fixes them, with no thank-you; others' stay theirs; comments on your own PR are `build`'s. Why: you see where every thread stands, and a reply per fix only added text.
- **Filed away, never deleted**: Why: the file is the only record of what was raised and why.

## Out of scope

- Worktrees for related repos.
- Your session drafting reviews or going back over proven findings, the 30-file split rule, per-finding summary notes, thank-you replies, and review files in an older format.

## Questions

- Over 600 words before. Cut it? → Cut, with related decisions grouped, but it still runs past 600: every decision that still holds stays, as agreed with the lean-skills request.
