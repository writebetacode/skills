Make each open PR/MR mergeable; never merge. Plan → its `open` MRs in NN order; else the one given (another repo's: its path from `<this skill's base directory>/../../bin/related-repos.sh --origin <its url>`; exit 1 → ask).

1. `view`: merged → next; not yours (`user`) → `review` skill on it; stop.
2. Its branch, fetched, rebased onto `origin/<branch>`; base per SKILL.md step 1 (plan) or the PR's, `edit-base` if the host's differs; `<this skill's base directory>/rebase-if-needed.sh <base>`; exit 1 → resolve where both sides' intent is clear, else `git rebase --abort`, report; stop. Anything changed → the full suite, formatter and linter, per SKILL.md step 2.
3. Failed `checks` → `failed jobs`, `ci-log` each: reproduced the way the job runs: a code failure → fix per SKILL.md step 2, the failing test as its test; infra, no log, or passing locally → report it, with its log.
4. Unresolved `threads` and `comments` whose last comment isn't the user's: a right, in-scope change → make it per SKILL.md step 2; else draft a reply: the answer, or why not.
5. Stop. Nothing to do → say it's ready to merge. Else per PR: rebased onto; CI fixes; thread fixes; reply drafts verbatim; what's left. End: "Look it over; say go to commit, push and post."

Go: commit per SKILL.md step 3; `git push` (`--force-with-lease` if rebased); `reply` each draft; never resolve a thread, even a bot's. Then `checks`; failed → steps 3–5 again; 3 rounds → stop with what's left.
