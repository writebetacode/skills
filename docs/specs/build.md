# Build

`build` turns what's decided (a plan, a bug's findings, or a small request with nothing in doubt) into tested pull requests, reviews each once it's complete, and lands them, stopping once per PR for you to look it over.

## Why

Testing first, honest self-review, true docs and walking a PR through CI and comments all take discipline, and each one skipped comes back as a bug, a stale doc or a stuck PR.

## What

It builds from `plan`'s folder in your vault (checked specs, a ticket per PR, tasks), `research`'s findings or your request, a task at a time, each task its own commit, then opens the PRs and lands them: rebasing, fixing CI and answering threads, never merging.

## Decisions

- **Never asks what you mean, and a direct request is one PR's worth**: Why: doubt means planning isn't finished, and splitting work into PRs is planning. A dependency upgrade too big for one PR is left to you.
- **Test first, each task committed as it passes**: Why: a test written after the code proves only what the code does.
- **One review and one stop per PR**: Why: only the whole branch shows what its tasks do together, and you can look once at the whole PR. No second review after the fixes: the tests cover them. Possibly-withdraw findings are listed, not fixed.
- **The plan's ticket file and specs, never the tracker's; a change to either goes back to `plan`**: Why: they're what `plan` checked and you agreed.
- **Docs a change makes untrue are fixed in its commit, never history or the plan's specs**: Why: whoever makes a change knows what it made untrue; the plan's specs are what the code must match.
- **Specs ship with the first commit, and one changed on the base goes back to `plan`**: Why: teammates and `review` read the repo's copy, and overwriting it would undo someone's change.
- **No hub line for each PR opened or merged**: Why: your host already keeps that history, and the vault guide keeps hubs to what's true now.
- **Stays in your worktree**: Why: switching the main checkout would change another session's branch.
- **A CI test that passes locally is reported, never chased**: Why: proving a flake took dozens of runs, and fixing one mid-landing mixes unrelated work into the PR.

## Acceptance criteria

- Each acceptance criterion gets a test that fails first, then the least code that passes; a bug's repro is the first test.
- Each task is one commit, made through `commit` once its tests, formatter and linter pass.
- After a PR's last task, `review` runs once on the whole branch, its findings fixed except those marked possibly withdraw or disputed, which the stop lists with why.
- It stops once per PR, naming each criterion's test, and asks before opening PRs, then gives their links in merge order.
- Landing rebases, fixes CI and answers threads, then waits for your go to push and post; it never merges.
- Uncommitted work from an ended session is picked up, never built again.
- Once every PR merges, it prunes their branches and offers to archive the plan, whose note is marked completed.

## Out of scope

- A stop or review after each task, and a review of landing fixes.
- Carrying code over from a split branch, investigating a flaky CI test, and planning a too-big dependency upgrade.
- A hub line for each PR opened or merged.
