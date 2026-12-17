# PR

`pr` opens, updates, drafts, readies and merges the current branch's pull request, or GitLab merge request, so you never hand-write its title or description. It handles one PR per branch and never comments on its size, since splitting work is planning.

## Why

Writing a title in the repo's style and filling its template by hand is busywork, a squash merge drops co-authors unless the message carries them, and after one git won't delete the local branch with a plain `git branch -d`.

## What

It works on GitHub and GitLab, saying "pull request" or "merge request" to match, and squashes on merge unless asked for a merge commit. For stacked PRs, its caller gives the base. The model already knows `gh` well, so only `glab`, `acli` and the commands with a trap are written out.

## Decisions

- **Never sizes a PR**: Why: splitting is `plan`'s call, and `pr` can't act on it.
- **Only the GitHub commands with a trap are written out**: Why: the model runs everyday `gh pr` commands correctly on its own, and listing them cost words on every run. Kept: waiting on checks (a timeout isn't a failure, and no checks means passed), merging with `--repo` (without it, `--delete-branch` switches and deletes local branches and worktrees), and the two whose command isn't the obvious one: drafting and finding a commit's failed jobs. `glab` stays written out in full, since models know it less well.
- **The squash message carries every co-author itself**: Why: a message `pr` writes replaces the credit lines hosts would add, and model trailers carry no email, so they're kept per model name.
- **No AI attribution in titles or descriptions**: Why: teammates read the PR as yours, and the commits already credit the model.
- **The description sits between markers**: Why: an update replaces only its own part and keeps what others wrote byte for byte.

## Acceptance criteria

- On a feature branch, it opens one PR titled in the repo's style, with the repo's template or Tickets, Summary and Changes, wrapped in `<!-- pr-body:start -->` and `<!-- pr-body:end -->`, and no AI attribution.
- With no `origin` remote, or on the default branch, it says so and stops.
- It won't merge while checks fail or commits are unpushed.
- A squash keeps GitHub's `(#123)` ending when the repo's history uses it, and every co-author.
- After a merge, it deletes the local branch once fully merged and free, squash merges included, and names any branch it keeps, with why.

## Out of scope

- Splitting a branch into several PRs, and a merge-order section in the description.
