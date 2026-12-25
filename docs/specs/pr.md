# PR

`pr` looks after a pull request on GitHub, or a merge request on GitLab, the current branch's unless you name another: it opens one, updates it, marks it draft or ready, asks people to review it, comments on it, runs its failed checks again, closes or reopens it, and merges it. It finds pull requests for you too. You can ask for it yourself, and other skills go through it: `build` opens its pull requests with it, and `release` opens and merges its release PR with it. It works on one PR per branch.

## Why it exists

A title in the repo's style and a filled-in template are busywork to write by hand, and easy to get slightly wrong. Merging has traps of its own. A squash message a tool writes replaces the credit lines the host would have added, so co-authors quietly lose credit unless the message carries them. Git won't delete a squash-merged branch with a plain delete, so cleaning up means checking each branch yourself. And the host's own clean-up after a merge can switch your branch, force-delete a local branch holding commits you never pushed, or remove the worktree that holds it.

## Opening and updating

A branch that already has an open PR gets that PR updated, never a second one. On the base branch itself, it won't open one: the work needs its own branch. With no `origin` remote there's nowhere to open it, and it says so. It pushes the branch first, never forced, and stops, saying why, if the push is rejected: a rejected push means the remote has work it would throw away. Uncommitted changes are named as not in the PR, so you know what it doesn't hold.

The base is the one a caller gives, which is how `build` stacks PRs. Otherwise an existing PR keeps its own base, so updating a stacked PR doesn't widen it to cover the PRs below it. Otherwise it's the repo's default branch.

The title is the caller's if it gives one, else it follows the style of the repo's recent merged titles, so the PR reads like the rest of the team's. When no style is clear, it's a conventional title with the ticket from the branch name, like `fix(#142): Stop double-charging empty carts`. The description fills in the repo's own template if it has one. Otherwise it's a short default: the tickets, a short summary of what changed and why, and a line for each changed file, grouped once there'd be more than ten. An issue is linked only once it's been found on the host, so the description never links a ticket that isn't there.

What `pr` writes in a description sits between two hidden markers. An update replaces only what's between them and keeps the rest byte for byte, since teammates and bots write in descriptions too. A PR that has no markers yet gets `pr`'s part added at the top. The title changes only when it no longer fits the work. A new PR is assigned to you.

Draft and ready change only when you ask.

Updating a PR's description changes only what's between its markers, spliced by `wbc`, so text a teammate or bot added around them stays exactly as it was. The markers are found whatever line endings the description was saved with, since a description can come back with Windows ones, depending on where it was last edited, and a missed marker would stack a second copy of the section on every update. Markers that are broken stop the update rather than guess.

## Everything else you'd do to one

`pr` does the everyday jobs around a PR, not only the ones `build` needs. A missing one costs more than a trip to the browser: a session that can't do something through `pr` reaches for the host's own tool, where nothing below is promised.

- Reviewers, labels and assignees are added and taken off by name, the rest left as they are. Asking someone who has reviewed already asks them again. They're read back after, since a host can take a list and keep only part of it.
- A comment goes on the PR as a whole. Unless the words are yours as given, you see it first. Changing or deleting one afterwards works as `review` does it, only ever for your own.
- Failed checks can be run again, for the flaky job or the runner that died. Only the failed ones run, and one that isn't the host's own to run is named with its link. `pr` does it when you ask, never by itself: a rerun that passes can hide a test that fails now and then.
- Closing leaves the branch, here and on the host, so reopening is always possible while the branch is there. A merged PR can't be closed, and it says so.
- Finding looks in this repo or one you name, by words, state, author, reviewer or label, twenty at a time. What's waiting on you across every repo is `daily`'s to gather.

These change only when you ask. `pr` never picks a reviewer or a label for you.

## Merging

It won't merge while a check has failed or is still running, or while your local branch has commits the remote doesn't, since merging deletes the branch and those commits would go with it. Waiting for checks takes as long as CI takes: a wait that outlasts the shell isn't a failure, and a repo with no checks counts as passed. A merge happens there and then, or not at all, and what merges is the commit whose checks passed, even if someone pushes meanwhile. One the host refuses stops it, with why, and so does one the host only queues for later, which would otherwise pass for merged.

PRs stacked on the one being merged move onto its base first, a teammate's too, and are named afterwards. Merging deletes the branch they're based on, and the host closes a PR whose base is gone: two were lost that way, and had to be opened again as new ones. They move before the merge, since a repo can be set to delete a branch the moment it merges, which leaves no time after. If one can't be moved, nothing merges, and if the host refuses the merge, they go back where they were. They stay moved when it's only queued, or nobody can tell whether it went in, since the branch may still go, and what it says then names them. A branch the host won't delete, like a protected `develop`, keeps the PRs based on it. Merging the repo's default branch into another, as some teams do to release, deletes it nowhere, and it isn't offered for cleaning up.

It squashes unless the caller asks for a merge commit, as `release` does. A squash's message is written, not left to the host. Its subject is the PR's title, with GitHub's `(#123)` ending when the base branch's history uses it, since people and tools find PRs by that number. Its body is up to five of the most important why-bullets from the PR's commits. Then come co-author lines for everyone else who should get credit: each co-author on its commits, and each other person who wrote one of them, like a reviewer whose suggestion was applied. Each gets one line: a person is known by their email, and a model by its name, since different models can share one email and each still earns its credit. You're not listed on your own PR, since you're its author, but you are on someone else's you wrote part of. `wbc` writes the subject and the credit lines from the commits, so no co-author is dropped or doubled by hand; the model picks only the bullets, by number, so none gets reworded or mangled on its way through a shell.

After the merge it cleans up, and the host is kept off your local branches and worktrees so that only `pr`'s own clean-up touches them. It tidies your main checkout wherever it's run from, since Claude Code stops a session in a worktree from stepping out to do that itself. If the merged branch is the one checked out there, it switches to the default branch, brought up to date unless you have uncommitted changes. A checkout on any other branch stays on it, since another session may be at work there. Then it deletes the local branch only if it's fully merged, squash merges included, and names any branch it kept, with why. Work counts as merged even when someone has changed the same lines since: compared only with the base as it stands now, a merged branch looked unmerged, so it was kept, and a rebase replayed it into conflicts. Squashed work that was taken out again since doesn't count, in whole or in part, so its branch stays for whoever puts it back. That holds once someone has added a line beside it, changed it or renamed its file first: `wbc` follows the work's lines through each later commit, since matching them by their text lost them at the first edit. A merge commit keeps the branch's own commits in the base, so there nothing is lost and the branch goes. A block of lines moved whole to another file is followed there. A single line that turns up in another file isn't, since any file can gain a like one, so its branch stays. A branch stacked on work that was taken out can stop on a conflict when it's rebased, leaving whoever rebases it to say whether that work comes back. A commit with a line the base never had is ruled out at once: trying it on each version of a busy file took 16 seconds on a branch far behind. One gap is known: work taken out where something else goes in at the same spot passes for changed. A branch checked out in a worktree is kept, except in one the skills made for a plan, which goes too once it holds nothing uncommitted. `build` cleans up after a plan the same way, so the two can't drift apart.

## The same on every host

`pr` says what it wants done, and `wbc` knows how each host does it, traps included: waiting on CI, merging without the host touching your local branches, and keeping a draft a draft when only its title changes. `pr` used to spell those out for each host, which cost words on every run and still left a model to get one wrong.

## Promises

- It never comments on a PR's size or suggests splitting it. Splitting work is `plan`'s call, and `pr` can't act on it.
- Titles and descriptions carry no AI attribution, whatever your tool's defaults say. The commits already credit the model, and teammates read the PR as yours.

## What it leaves out

- Splitting a branch into several PRs: that's planning.
- A merge-order section in the description. `build` tells you the order.
- Merging by itself once checks pass. A merge happens there and then, or not at all.
- Milestones, project boards, locking a conversation, and deleting a PR: rare, and easy on the host's own page.
- Closing tickets on merge, like a "Closes #142" line. Tickets go through steps like QA or a release candidate before they're done, so a merge should never close one.
