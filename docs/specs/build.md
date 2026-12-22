# Build

`build` turns work that's already decided into pull requests (or GitLab merge requests) that are tested, reviewed and ready to merge. It takes three kinds of input: a plan from `plan` (agreed specs, a ticket for each pull request, and tasks, one per commit), a bug's findings from `research`, or a small request you give it directly with nothing left to decide. It also lands pull requests: given one that's open, or asked to get the current branch's through CI and review, it rebases it, fixes what CI caught and answers review threads, so it's ready for you to merge.

It's for the developer who wants disciplined work and still decides what goes out: it commits on its own, but never pushes, opens a PR or posts until you say go, and never merges a PR. It sits between `plan`, which decides what to build, and you, who decide what ships. It keeps its place and commits its tasks through `wbc`, opens pull requests through `pr`, has `review` look over each one, and keeps its records in your knowledge vault through `vault`. It works the same whichever host your repo is on.

## Why it exists

Testing first, an honest look at your own work, docs that stay true, and walking a PR through CI and comments all take discipline, and each one skipped comes back later as a bug, a stale doc or a stuck PR. `build` makes those steps the default.

It also draws a line: once work reaches `build`, what to build is settled.

## Keeping its place

`build` doesn't work out for itself which step comes next. It asks `wbc`, does the one step it gets, and says when that's done, until `wbc` says to stop. The order used to be prose the model followed, and in long work a step could drop out unseen, like a review never started.

Work an ended session left uncommitted is carried on, never built again, and a PR whose tasks are all done but not yet reviewed goes straight to its review.

Name a plan and it carries on with that one. Name none, with more than one ready to build, and it shows you the plans, each with how far it's got, and asks which, even when you're on one of their branches. It never picks for you: the one it would guess is often the one you've just left. Each PR gets its own worktree, so two sessions can build two plans, or two AI tools one plan, at once.

`build` moved to this only because, on the same long piece of work, it then skipped fewer steps: none in 12 runs, against 2 in 12, too few to rule out luck.

## Sharing a plan

A plan can give some of its PRs to another AI tool. `build` takes only those meant for the tool it runs in, then tells you which to open for the rest, and you start that one yourself. It never calls another tool. Agents handing each other jobs was planned first and dropped: the one waiting sat blocked, and you'd see only its summary.

## Building only what was decided

`build` never asks what you mean. Doubt about a request means planning isn't finished, so anything it can't build as asked goes to `plan`. Asking used to mix planning into building.

A direct request, or a bug's findings, is built only when it's one PR's worth of work with nothing in doubt: what changes, where, and what done looks like. Anything bigger goes to `plan`, however exact the request, because splitting work into PRs is planning. The one exception is a dependency upgrade too big for one PR: `build` says so and stops, leaving it to you, since plans for an upgrade alone were a path nobody took.

From a plan, it builds only from what `plan` wrote and its checker confirmed: the specs and the PR's ticket file, each read whole. It never builds from the research behind the plan, the bug's findings, or the ticket as filed in your tracker, since those can differ from what you agreed. A plan whose specs aren't approved goes back to `plan` first. It finds a plan by name wherever in the vault it lives, an idea's folder included.

## Test first, a commit per task

Each acceptance criterion gets a test that fails for the reason the criterion names, run and seen to fail, before any code. Then the least code that makes it pass. A bug's repro is its first test. A test written after proves only what the code does. `build` never weakens a test to get it passing.

Each task is its own commit, made only once the full suite, the repo's formatter and its linter pass, so CI doesn't fail on formatting. `build` finds out how the repo runs those once, at the start of a PR, and `wbc` runs them before every commit and refuses the commit when one fails. Only the task's own files are staged, by name. Then it moves on to the next task without asking. It used to stop for a go before every commit, but each stop pulled you back for a look you can take once, at the whole PR.

Docs a change makes untrue (a README, a spec, a docstring, a comment) are fixed in the same commit, unasked: whoever makes a change knows what it made untrue, and a stale doc misleads the next reader. History is left alone, like changelogs and migrations, since it records the past. So are the plan's specs, since they're what the code has to match.

## One review and one stop per PR

After a PR's last task, `review` reviews the whole branch once against its base, holding it to the ticket's criteria, its tasks and the plan's specs (or the findings or request, word for word). It's told which later PRs in the plan come next, so it doesn't flag their work as missing. A review after every task mostly re-read work you'd just looked over, and only the whole branch shows what its tasks do together.

`build` fixes each finding and commits the fixes, with three exceptions it lists for you instead. A finding the review marked as possibly worth withdrawing stays your call: fixing it unasked adds churn you'd then have to read. A finding `build` thinks is wrong is listed with why. So is one only you can settle, like a gap in a spec you approved, and it doesn't hold up the stop: that's where you hear of it. There's no second review after the fixes: the tests cover them, and you see them at the stop.

Then it stops once for the PR, showing each task, the test that proves each criterion, the files changed, the review's fixes and every finding it left, with why. Your go carries a plan on to the tool's next PR, or for a direct request opens the PR and starts landing it.

Changes you ask for at a stop, within the ticket, are made test-first and committed with no new review, since you're the one reviewing them. Later tasks not yet built are reshaped to match (a rename means later tasks use the new name), while committed work stays as you saw it. A change to a ticket's what, why or criteria, or to a spec, or one that outgrows the PR, goes back to `plan`, whether you ask at a stop or a reviewer asks in a thread. `build` picks up again once the revision's approved. Tickets and specs are what you agreed and the checker read, so they don't change quietly mid-build.

## Specs are there first

A plan's specs are already on its branch when `build` starts, committed when the plan was approved, so teammates, their agents, CI and `review` read the same copy the code was built from. The tickets and tasks stay in your vault. There used to be a second copy of each spec with the plan, copied into the repo by the first commit, and keeping the two level cost real work: starting a build overwrote an edit nobody had committed, and follow-up work on a branch lost the spec changes already there.

A plan can wait a while before it's built. So starting its first PR brings the branch up to date with the default branch, after checking whether anyone changed one of its specs there meanwhile. If so, nothing moves and the plan goes back to `plan`: git would happily merge two changes to different paragraphs that say opposite things. It doesn't try to tell this plan's own merged PRs apart from another person's edit: that's rare, and costs one revision.

## Branches, stacks and worktrees

Each PR gets its own branch. One that doesn't stack is cut from the latest default branch on the remote, never a local copy that may be stale. When a plan's PRs stack, each branch is cut from the PR below it, or from that PR's own base once it has merged. One that shares only the plan's specs with the PR below is cut where those were agreed, so it needn't wait. A plan can span several repos, and each PR is built in its own repo.

Each of a plan's PRs is built in its own worktree. `build` never switches the branch of the checkout you're in: another session, or you, may be working there. A session that sits in a clean worktree of its own builds there, and a branch already checked out is built where it is. A direct request is built where you are.

## A repo with no remote

New local work often has no remote yet, so there's no PR to open and nowhere to push. `build` still stops once, after the review, for you to look the work over. On your go it moves the local default branch up to the finished branch and deletes that one where that's safe, saying so when it's kept: a worktree of your own keeps the branch it's on, and so does any checkout with uncommitted changes. A go given in a later session does the same. When the default branch has moved on, as it does each time the first of two plans finishes, the branch is brought up to date first and the checks run again, so nothing is merged that wasn't tested together. A conflict stops it. It tags the result only when you ask, since a version is yours to name. Before this, each was finished by hand.

## Opening and landing

When a plan's last PR is built, whichever tool built it, or the rest wait for these to merge, `build` lists the built ones in merge order, says which ship together, and asks before opening them. It opens them through `pr` in that order, each on its base, then gives you their links in it, since the PRs don't show it. Once they merge, it carries on with the rest.

Landing makes each open PR mergeable, and never merges it. A PR someone else wrote goes to `review` instead, since landing is for your own work. A PR in another repo is landed in that repo's checkout, which `build` finds among your related repos or asks you for.

For your own PR, `build` first takes in anything pushed to the branch from elsewhere, like a reviewer's applied suggestion, so its own push can't wipe it out. It rebases only when the branch needs it: when it still carries work its base already has (a PR it was stacked on that merged, squashed or not), or when it conflicts with the base. A PR whose base has moved is pointed at the right one on the host too. It resolves a conflict only where both sides' intent is clear, and otherwise stops and tells you.

A CI failure in the code is fixed test-first, with the failing test as its test. An infrastructure failure, a job with no log, or a test that fails in CI but passes locally is reported with its log and left alone: proving a flaky test took dozens of runs, and fixing one mid-landing mixes unrelated work into the PR. Each unresolved review thread whose last word isn't yours gets the change it asks for, when that's right and in scope, or else a drafted reply with the answer or why not.

Then it stops again, showing for each PR what it rebased onto, what it fixed, each reply draft word for word, and what's left, or saying it's ready to merge when there was nothing to do. Nothing is pushed or posted until you say go. On go it commits, pushes, posts the replies and checks CI again. A failure starts another round, with its own stop for your go, and after three rounds it stops with what's left. Landing fixes get no review of their own: the tests and CI cover them. They're committed through `commit`, since a PR being landed may have no plan and no place kept.

It never resolves a thread, even a bot's. The person who opened it, or you, decides when it's settled, and a resolved thread collapses before they can check the fix.

## Closing a plan

Once every PR has merged, `build` deletes their local branches and worktrees where that's safe, and offers to archive the plan. On your yes, it moves the plan in with the completed ones, dated, and marks its note completed. A plan you kept in an idea's folder stays there and is only marked.

Archiving moves the folder through the vault's own command, which refuses a target that's already there rather than nesting one folder inside another the way a plain move does.

## The vault

`build` only saves to your vault, never looks things up there: it builds from the approved specs and ticket alone. It records what it writes, moves or finishes, and any fact that changes what one of your hubs says. It doesn't log each PR opened or merged on a hub, since your code host already keeps that history and hubs hold only what's true now.

## What it leaves out

- Merging a PR. Every one waits for you. Only a repo with no remote is merged here, locally, on your go.
- Closing or moving a ticket when its work merges: tickets go through steps like QA or a release candidate before they're done.
- Watching your PRs on a loop. Landing runs when you ask, since you'd rather say when.
- A stop or a review after each task, and a review of landing fixes.
- Investigating a flaky CI test, carrying code over from a branch split into several PRs, and planning a dependency upgrade too big for one PR.
- Proving a criterion by running the app instead of a test. That may come later.
