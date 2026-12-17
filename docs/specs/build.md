# Build

`build` turns what's decided (a plan, a bug's findings, or a small request with nothing in doubt) into tested pull requests, reviews each once it's complete, and lands them, stopping once per PR for you to look it over.

## Why

Testing first, honest self-review, true docs and walking a PR through CI and comments all take discipline, and each one skipped comes back as a bug, a stale doc or a stuck PR.

## What

It builds from `plan`'s folder in your vault (checked specs, a ticket per PR, tasks), `research`'s findings or your request, a task at a time, each task its own commit.

## Behaviour

- A request or findings that fit one PR, with nothing in doubt, are built without questions; anything else goes to `plan`, except a dependency upgrade too big for one PR, which it stops on and leaves to you.
- Each acceptance criterion gets a failing test, then the least code that passes. A bug's repro is the first test.
- Docs a change makes untrue are fixed in its commit, never history or the plan's specs. The repo's formatter and linter run on what it changed.
- Each task commits as soon as its tests pass; a commit hook's rewrites are staged and tried once more.
- After a PR's last task, `review` runs once on the whole branch against its ticket, tasks and specs. `build` fixes each finding, except one marked as possibly worth withdrawing or one it thinks wrong, which it lists with why.
- Then it stops once for the PR: what each task did, each criterion's test, the review's fixes and what's left for you. Changes you ask for reshape only uncommitted tasks; one that changes a ticket or spec goes back to `plan`.
- Work left uncommitted when a session ended is picked up, never built again.
- It commits the plan's specs with the first task, each at its path in the repo, never tickets or tasks.
- It lists the PRs in merge order and asks before opening them, then gives their links in that order; the PRs themselves don't list it.
- Landing, it rebases, fixes CI and answers threads, then waits for your go to push and post, never merging. A CI test that fails there but passes locally is reported with the job's log and left for you; a PR someone else wrote goes to `review`.
- A PR in another repo is landed in that repo's checkout.
- Once every PR merges, it prunes their branches and offers to archive the plan.
- Each PR opened or merged goes on the feature's hub in your vault, or the repo's, a merge updating its `opened` line in place; an archived plan's note is marked completed.
- In a local-only repo, it works against the local default branch without asking for a host.

## Decisions

- **Never asks what you mean, and a direct request is one PR's worth**: Why: doubt means planning isn't finished, and splitting work into PRs is planning.
- **Each task commits as it passes; one review and one stop per PR**: Why: only the whole branch shows what its tasks do together, and each stop resent the session for a look you can take once at the whole PR. No second review after the fixes: the tests cover them, and you see them at the stop. Possibly-withdraw findings are listed, not fixed, since fixing them unasked adds churn.
- **The plan's ticket file and specs, never the tracker's, and a change to either goes back to `plan`**: Why: they're what `plan` checked and you agreed; a filed copy can drift, and committed work stays as you saw it.
- **Docs a change makes untrue are fixed in its commit, never history or the plan's specs**: Why: whoever makes a change knows what it made untrue; a changelog records the past, and the plan's specs are what the code must match.
- **Specs ship in the first commit, in each repo, and the vault keeps what was planned**: Why: it's the first change relying on them, teammates, CI and `review` read the repo's copy, and the plan's copy records what was agreed. One changed on the base goes back to `plan`, since overwriting it would undo someone's change; telling this plan's own merged changes apart isn't worth it.
- **A merged PR updates its `opened` hub line in place**: Why: hubs say what's true now.
- **Stays in your worktree**: Why: switching the main checkout would change another session's branch.
- **A CI test that passes locally is reported, never chased**: Why: proving a flake took dozens of runs, and fixing one mid-landing mixes unrelated work into the PR.

## Out of scope

- A stop after each task, a review after each task, and a review of landing fixes.
- Carrying code over from a split branch, investigating a flaky CI test, and linking the repo's specs from an archived plan's note.
- Planning a dependency upgrade too big for one PR, and editing earlier PRs to add the later ones' links.

## Questions

- Over 600 words before. Cut it? → Cut, with related decisions grouped, but it still runs past 600: every decision that still holds stays, as agreed with the lean-skills request.
