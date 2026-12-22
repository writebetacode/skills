# Proposed improvements

Ideas for new skills, agents and features in this plugin that haven't shipped, and what we decided about each. Check here before proposing something: a rejected idea stays rejected, so it shouldn't come back. Once an idea ships, its row goes.

Each idea has one status:

- **Proposed**: suggested, not decided yet.
- **Planned**: agreed and on the way.
- **Skipped for now**: not now, maybe later.
- **Rejected**: never.

| Idea | Status | Notes |
| --- | --- | --- |
| Deploy and watch releases | Rejected | Watching the deploy after a release, checking health and offering a rollback. The maintainer doesn't want it. |
| Check changes in the running app | Skipped for now | `build` running the app with Claude Code's `run` skill to prove user-facing criteria, not just tests. |
| Release backports and hotfixes | Skipped for now | Letting `release` cut versions from maintenance branches, not only the default branch. No need for it now. |
| Multi-day recaps | Rejected | A summary of a week or a sprint for standups and status updates. The maintainer will never need it. |
| Watch your PRs on a loop | Rejected | Fixing CI and drafting replies in a long-running loop. The maintainer wants to ask when they're ready instead. |
| CI for this repo | Skipped for now | Running `check.py` and markdownlint on PRs. Not needed while one person maintains it. |
| README section check | Skipped for now | `check.py` checking that each skill has its README section. Not needed while one person maintains it. |
| Close tickets when the work merges | Rejected | `pr` writing "Closes #142", or `build` moving the ticket to Done, once the last PR merges. Tickets go through steps like QA or a release candidate before Done, so a merge should never close one. |
| `wbc:learn`: turn repeated corrections into repo rules | Skipped for now | Proposing a `CLAUDE.local.md` line for a correction you made in a repo on two or more days, and drafting an issue here when a wbc skill misfires. `setup` did this until 0.6.0, and the setup spec decided against a separate skill, since each one adds a description to every session. Not now. |
| Check copies that must match word for word | Skipped for now | `check.py` flagging a skill whose copy of `plan`'s lint line differs from `plan`'s. Not now. |
| One lint script for every file type | Skipped for now | `bin/lint-md.sh` growing into `bin/lint.sh`, which lints any file the skills write with whatever the repo uses for that type (pre-commit, a configured eslint, prettier or ruff), and Markdown as now. `build` and every skill would call the same script, so which linter and config lives in one place. Needs a design for which linters it detects. |
| Coverage list in the review file | Rejected | A section in `review`'s file listing each name the change touches and where it looked for uses. The maintainer wants the file to hold its findings, what it couldn't check and the short verdict at its top, nothing more. |
| Check sibling folders when no related repos are listed | Rejected | `review` searching every checkout next to the repo when its `## Related repos` list is empty, as the old `pr-review` skill did. The maintainer keeps the list filled in with `setup` instead. |
| One host table per host for pr, review and build | Rejected | Merging the GitHub and GitLab PR commands those three share into one table per host, so build stops reading the other two skills' tables. pr and review would each load commands they never run, just to save build one cross-read. |
| Run daily's re-reviews in parallel subagents | Rejected | `daily` re-reviewing each PR in its own subagent, all at once, now that a subagent can start `review`'s checker. The maintainer wants them in their session, one at a time. |
| Plain words after `/wbc:daily` | Rejected | Running the EOD for "recap" or "end of day", and the standup for "plan", instead of naming the two commands. The maintainer wants `daily` to stay strict and will learn the two commands. |
| A code vault | Skipped for now | An index of every repo's code, built with something like tree-sitter, that `review` and `research` could search to find every caller of a name across repos without searching each one. It may be a separate tool, and would join through `wbc:vault` like any other kind of vault. |
| Build independent tasks in parallel | Proposed | `build` running a plan's tasks that don't depend on each other in their own worktrees, then merging them, instead of one after another. A hand-written prompt did this for the knowledge vault's last 22 tasks, with two merge conflicts to settle. Needs a way for `plan` to say which tasks depend on which. |
| Catch voice's tells before a reply is shown | Rejected | A hook that reads each reply and sends it back when it holds one of `voice`'s tells, like a bold lead-in. You want `voice` to stay rules Claude writes by, so text comes out right the first time, never a check that rewrites it after. `voice` became a recipe of what good text is instead, and the eval suite's `voice` case watches for the tells. |
| Drop GitLab and Jira | Rejected | Cutting the GitLab tables from `pr`, `review`, `build` and `daily`, and Jira from `ticket` and `daily`, since this machine's sessions never used them. The maintainer uses both at work. |
| Drop PR reviews | Rejected | `review` keeping only local reviews, with no walk, posting, threads or filing away, since this machine's sessions never reviewed a PR. The maintainer reviews PRs at work. |
| GitLab releases | Skipped for now | `release` tagging and publishing on GitLab as it does on GitHub. Dropped because nothing the maintainer releases lives on GitLab; add it back if that changes. |
| Resume a stopped release | Skipped for now | `release` picking up a stopped release at its first step not done, adding commits landed since. No release has stopped partway, so a stopped one is finished by hand; add it back if they start to. |
| Drop vault to-dos | Rejected | `vault` losing its to-do notes, their template and list, since this machine's vault holds none. The maintainer uses them at work. |
| Drop people hubs | Rejected | The vault's `person` kind and its rules, since this machine's vault holds none. The maintainer uses them at work. |
| Drop `vault tidy` | Rejected | The check that cleans up a vault's broken links and stale claims, never run here. It's the only thing that cleans the vault, and it costs nothing until asked for. |
| Drop daily's update PRs | Rejected | The standup's Dependabot and Renovate item. The maintainer's personal repos use them. |
| Drop setup's debug-tool suggestions | Rejected | `setup` proposing `## Debug tools` lines for a repo that `research` reads. Cheap, and it runs only during setup. |
| Drop Obsidian's command-line tool | Rejected | The vault scripts writing plain files instead of going through Obsidian, whose freezes took two fixes. It hasn't been a problem since those fixes. |
| Drop setup's Obsidian settings checks | Rejected | `setup` warning when Bases is off (a new Obsidian vault) or Daily notes' date format differs (a rerun). Short, and it catches quiet breakage. |
| Say where things stand after a merge | Rejected | `pr`, `build` and `release` ending each merge reply with the branch you're on, uncommitted files and unpushed commits. The maintainer asked for it once, as a one-off. |
| Drop dated and per-change spec handling | Rejected | `plan` assuming one spec per area. In a repo that dates its specs, it would add an undated file beside them instead of updating the one that holds the area. |
| Every host through `wbc` | Planned | `wbc` hiding GitHub, GitLab and Jira behind one set of commands, so the skills name none of them, and one can be swapped for another by writing one piece. GitHub first, then GitLab and Jira, tested on saved sample answers and confirmed by the maintainer at work. Waits for `wbc`'s trial on `build`. |
| Specs written on the plan's branch | Planned | `plan` writing a plan's specs straight onto its branch in the repo, so there's one copy and nothing to keep level. The vault keeps the request, tickets and tasks. Waits for `wbc`'s trial on `build`. |
| One-call vault saves, with hubs condensed | Planned | Saving to the vault as one `wbc` call that does all the filing, and long hubs cut down to what matters now. Nothing pivotal gets lost: a line leaving a hub moves word for word to a history note linked from it, decisions, causes and gotchas stay until a newer fact replaces them, a save that would lose a line is refused, and your own words are never touched. Waits for `wbc`'s trial on `build`. |
| Claude Code hooks that hold the skills to their promises | Rejected | Hooks that block things like a push before your go. They work only in Claude Code, and the skills have to work under any agent. |
| `voice` as an output style | Rejected | Loading `voice` through Claude Code's output styles, so it's always on. Only Claude Code has them, and the skills have to work under any agent, so `voice` stays a skill. |
