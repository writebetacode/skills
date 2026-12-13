# PR

`pr` opens, updates, drafts, readies and merges the current branch's pull request, or GitLab merge request, so you never hand-write its title or description. It handles one PR per branch and never comments on its size, since deciding how to split work is planning.

## Why

Writing a title in the repo's style and filling its description template by hand is busywork. After a squash merge, git won't delete the local branch with a plain `git branch -d`, so cleaning up means checking each branch yourself.

## What

It works on GitHub and GitLab, saying "pull request" or "merge request" to match. It matches the repo's title style unless its caller gives a title, fills the repo's template, and squashes on merge unless asked for a merge commit. For stacked PRs, its caller gives the base and the order they merge in. `build` cleans up merged branches the same way when it closes a plan.

## Behaviour

- In a repo with no `origin` remote, it says there is no `origin` remote and stops instead of asking which host it uses.
- Asked to open one, it opens one PR for the branch, however many files or concerns it spans, and says nothing about its size or splitting it.
- On the default branch, it won't open one, and says the work needs its own branch.
- Asked to update a PR that's stacked on another, it keeps that PR's base, so the title and change list cover only its own work.
- When it opens or updates one with uncommitted changes around, it says they aren't in it.
- It won't merge while checks fail or the branch has commits you haven't pushed.
- It waits for checks however long CI takes, so a slow pipeline never counts as failed. On GitHub it stops waiting at the first failed check.
- A squash commit keeps GitHub's `(#123)` ending when the repo's history uses it.
- A squash merge keeps everyone's credit: the newest co-author line per email for trailers with an email, the newest line per model name for model trailers without an email, plus a co-author line for each other person who wrote a squashed commit, like a reviewer whose suggestion was committed.
- After a merge in the main checkout, if nothing's uncommitted and the default branch isn't checked out anywhere else, it switches to the default branch and pulls (or stays local without pulling when there's no `origin` remote). Otherwise, as in a linked worktree, it only fetches when `origin` exists and stays on its branch.
- It then deletes the local branch once it's fully merged into origin's default branch (or the local default branch when there's no `origin` remote) and not checked out anywhere, squash merges included.
- When it keeps a branch, it names it and says why, like a failed fetch or git older than 2.38.

## Decisions

- **Size**: `pr` never sizes a PR. Why: a size warning pushes you to split, which is `plan`'s call, and `pr` can't act on it.
- **The squash message carries every co-author itself, deduplicating email trailers by email and model trailers by model name**: Why: a message `pr` writes replaces the credit lines GitHub and GitLab would add, so anyone it leaves out loses credit, and model trailers carry no email address. Deduplicating model trailers by model name also keeps credit for every distinct model that worked on a branch instead of collapsing them.
- **Cleanup**: `pr` and `build` clean up the same way, counting a branch as merged when merging it into origin's default branch (or the local default branch when there's no `origin` remote) would change nothing. Why: that catches squash merges, which a plain `git branch -d` refuses, and still works when closing a local-only repo's plan. Not two ways that can drift apart.

## Out of scope

- Splitting a branch into several PRs: that's `plan`.
