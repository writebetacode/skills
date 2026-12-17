# PR

`pr` opens, updates, drafts, readies and merges the current branch's pull request, or GitLab merge request, so you never hand-write its title or description. It handles one PR per branch and never comments on its size, since splitting work is planning.

## Why

Writing a title in the repo's style and filling its template by hand is busywork, and after a squash merge git won't delete the local branch with a plain `git branch -d`.

## What

It works on GitHub and GitLab, saying "pull request" or "merge request" to match, and squashes on merge unless asked for a merge commit. For stacked PRs, its caller gives the base.

## Behaviour

- With no `origin` remote, it says so and stops. On the default branch, it says the work needs its own branch.
- It opens one PR for the branch, however big, matching the repo's title style unless the caller gives one, and filling the repo's template.
- Updating a stacked PR keeps its base, so the title and changes cover only its own work.
- Uncommitted changes around are named as not in it.
- It won't merge while checks fail or commits are unpushed, and waits for checks however long CI takes, stopping at the first failure on GitHub.
- A squash commit keeps GitHub's `(#123)` ending when the repo's history uses it, and every co-author: the newest line per email, the newest model trailer per model name, and a line for each other person who wrote a squashed commit.
- After a merge in the main checkout, with nothing uncommitted and the default branch free, it switches to the default branch and pulls; otherwise it only fetches and stays put.
- It deletes the local branch once fully merged into the default branch and not checked out anywhere, squash merges included, and names any branch it keeps, with why.

## Decisions

- **Never sizes a PR**: Why: splitting is `plan`'s call, and `pr` can't act on it.
- **The squash message carries every co-author itself**: Why: a message `pr` writes replaces the credit lines hosts would add, and model trailers carry no email, so they're kept per model name.
- **`pr` and `build` clean up the same way**: a branch counts as merged when merging it into the default branch would change nothing. Why: that catches squash merges, and one way can't drift.

## Out of scope

- Splitting a branch into several PRs.
- A merge-order section in the description: `build` tells you the order.
