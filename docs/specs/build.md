# Build

`build` turns what's decided (a plan, a bug's findings, or a small request with nothing in doubt) into tested pull requests, reviewed once each is complete, and lands them, with your go-ahead before each commit, push or post.

## Why

Testing first, honest self-review, true docs and walking a PR through CI and comments all take discipline. Each one skipped comes back as a bug, stale doc or stuck PR.

## What

It builds from `plan`'s folder (checked specs, a ticket per PR, tasks), `research`'s findings or your request, a task at a time, and reviews each PR's whole branch once, after its last task.

## Behaviour

- A request or findings that fit one PR, with nothing in doubt, are built without questions. Anything else goes to `plan`.
- Each acceptance criterion gets a failing test, then the least code that passes. A bug's repro is the first test.
- It runs the repo's formatter on the files it changed, then the linter, so CI doesn't fail on formatting. When a commit hook rewrites its files, it stages them again and tries once more.
- Tasks get no review of their own. After each task it shows what it did and waits for your go-ahead to commit.
- A PR's last task is followed by one fresh `review` of the whole PR: its own commits since its base (a stacked PR's base is the PR before it, already reviewed) and that last task together, against its ticket, tasks and specs, with each finding checked by a fresh agent. `build` fixes each finding and re-runs the tests, then stops at that task's commit with the fixes listed apart from the task's own work. A finding the review marks as possibly worth withdrawing isn't fixed: it's listed with the reason, for you to say whether to fix it. A finding `build` thinks is wrong is listed too, with why.
- A task left uncommitted when a session ended is picked up at its stop, or at the end review when it's a PR's last task. It isn't built again.
- A single request or findings is one task, so its review and its commit stop come together.
- Changes you then ask for reshape only uncommitted tasks (a rename means later tasks use the new name).
- Changing a ticket's what, why or criteria, or a spec, goes back to `plan`, whether you ask then or in a review thread.
- It commits the plan's specs with the first task, each at its path in the repo, but never tickets or tasks. In a local-only repo with no `origin` remote, it treats the repo as local-only without asking for a code host, checks for base spec changes against the local default branch without fetching, treats a spec planned before the repo's first commit as new, and carries split tasks against the local default branch.
- After the last task, it lists the PRs in merge order by ticket title and asks before opening them.
- When landing, it rebases, fixes CI and answers threads, then waits for your go-ahead to push and post, never merging. Those fixes get no review of their own: the tests and CI cover them.
- A CI test that passes locally goes to `research`. `build` fixes the PR's fault and reports anything else.
- A PR someone else wrote goes to `review`.
- Given the link of a PR in another repo, it lands it in that repo's checkout, asking where that is when it isn't one of your related repos.
- Once every PR merges, it prunes their branches and offers to archive the plan.
- With a vault, as PRs open and merge it records what shipped, and in which PR, on the feature's hub, or on each repo's hub when there's no feature. When a PR merges and its hub already holds an `opened` line for that PR, it updates that line in place to `merged` with the merge date instead of adding a second line. Archiving marks the plan's note completed.
- With a vault, the archived plan keeps each spec as it was planned and links to the repo's copy, which is the one that stays current, or lists the spec's path on the local default branch when the repo has no `origin` remote or no remote PR link.

## Decisions

- **`build` never asks what you mean**: Why: doubt means planning isn't finished.
- **A direct request is one PR's worth**: Why: splitting work into PRs is planning, however exact the request.
- **One review per PR, after its last task**: Why: a review after every task mostly re-read work you'd just looked over, and only the whole branch shows what the tasks do together. Not reviewing again after the fixes: the tests cover them, and you see them at the commit stop.
- **The end review runs before the last task's stop**: Why: you see the last task and the review's fixes in one look, rather than a second stop for the fixes alone.
- **Findings marked possibly withdraw are listed, not fixed**: Why: the review judged them not worth changing, so fixing them unasked adds churn you'd then read. Listing them keeps the choice yours.
- **The plan's ticket file, not the tracker's**: Why: it's what `plan` checked and split into tasks. A filed copy can drift or not exist yet. A plan without tickets goes back to `plan`.
- **At a pause, changes reshape only later tasks, and a ticket or spec change needs replanning**: Why: committed work stays as you saw it, and tickets and specs are what you agreed on and the checker read.
- **Docs a change makes untrue are fixed in its commit, unasked, never history or the plan's specs**: Why: whoever makes a change knows what it made untrue. A changelog records the past, and the plan's specs are what the code must match.
- **The plan's specs ship in its first commit**: Why: it's the first change relying on them.
- **A spec changed on the base goes back to `plan`**: Why: overwriting it would undo someone's change. Not telling this plan's own merged changes apart: rare, and costs one revision.
- **Specs still ship in each repo, and the vault keeps what was planned**: Why: teammates, their agents and CI read specs in the repo, and `review` holds PRs to them there. The plan's copy is the record of what was agreed.
- **A merged PR updates its `opened` hub line in place**: Why: hubs say what's true now, and appending a second line left stale `opened` bullets stacked right above `merged` ones for the same PR.
- **`build` stays in your worktree**: Why: switching the main checkout would change another session's branch.
- **A split carries the branch's code and tests, and never touches the branch**: Why: the work's done and tested, and the branch is the only full copy until every piece merges. Carried code that fails alone goes back to `plan`.
- **CI findings serve only their own PR, and an older flaky test is only reported**: Why: a test can fail on a later PR for a new reason, and fixing one mid-landing mixes unrelated work in.

## Out of scope

- A review after each task, or of the fixes made while landing.
- Appending a duplicate `merged` line beside an existing `opened` line for the same PR on a hub.

## Questions

- This spec runs over 600 words. Cut it? → No. Every line is a behaviour or a Decision made on purpose.
