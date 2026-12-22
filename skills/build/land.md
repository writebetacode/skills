Make each open PR/MR mergeable; never merge. A code change here: a test failing for the reason, then the least code that passes, each doc it makes untrue fixed, then the full suite, the formatter on its files and the linter; never weaken a test. Plan → its `open` MRs in NN order; else the one given (another repo's: its path from `<this skill's base directory>/../../bin/wbc repo related --origin <its url>`; exit 1 → ask).

1. `view`: merged → next; not yours (`user`) → `review` skill on it; stop.
2. Its branch, fetched, rebased onto `origin/<branch>`; base the plan's `base:` (while that's a merged PR's branch, that PR's `base:`) or the PR's, `edit-base` if the host's differs; `<this skill's base directory>/../../bin/wbc branch rebase <base>`; stopped on a conflict → resolve it where both sides' intent is clear, else `git rebase --abort`, report; stop; exit 1 for anything else → its words; stop. Anything changed → the full suite, formatter and linter.
3. Failed `checks` → `failed jobs`, `ci-log` each: reproduced the way the job runs: a code failure → fix it, the failing test as its test; infra, no log, or passing locally → report it, with its log.
4. Unresolved `threads` and `comments` whose last comment isn't the user's: a right, in-scope change → make it; else draft a reply: the answer, or why not.
5. Stop. Nothing to do → say it's ready to merge. Else per PR: rebased onto; CI fixes; thread fixes; reply drafts verbatim; what's left. End: "Look it over; say go to commit, push and post."

Go: `commit` skill, staging by path only what this round changed; `git push` (`--force-with-lease` if rebased); `reply` each draft; never resolve a thread, even a bot's. Then `checks`; failed → steps 3–5 again; 3 rounds → stop with what's left.
