```
### Yesterday

- <thing done or decided: past tense, ≤15 words>

### Today

1. [<item>](<url>): <why it's there, ≤15 words>. `/wbc:<skill> <url | key>`

### Blockers

- <what's stuck, and who or what it waits on>
```

1. File away done reviews: per active repo (`<this skill's base directory>/active-repos.sh` prints their main checkouts), each file in `<<this skill's base directory>/../../bin/record-dir.sh reviews <checkout>>/active/` whose title line's PR (read nothing else) merged or closed → `<this skill's base directory>/../../bin/vault-note.sh move` it to `merged/` or `closed/` beside `active/`; `git -C <it> worktree remove <it>` for `${TMPDIR:-/tmp}/review-<repo>-<number>`, never `--force` (one with changes stays, said); remove `${TMPDIR:-/tmp}/review-post-<repo>-<number>/`; the `vault` skill, save, on the moved file.
2. Yesterday: the Done of the last day worked, ≤7 days back: its EOD, else `<this skill's base directory>/sessions.sh <day>` for the last earlier day with sessions, read as [eod.md](eod.md) would, Still to do too.
3. Today, numbered, in this order, each with its skill (`/wbc:review <url>`, `/wbc:build <url>`, `/wbc:plan ABC-123`):
   - Reviews, oldest PR first (`createdAt`, `created_at`): requested, or with pushes since their latest review, saying it needs another look.
   - Owed: mentions, threads, DMs and source to-dos awaiting them (never vault to-dos: longer-term), and each unresolved thread or general comment on their open PRs whose last word isn't theirs, with what it asks. A reply owed in a conversation ends its why with `(since <month> <day>)`: the day `<this skill's base directory>/owed-since.sh <link>…` prints (one call for all; `new` → today), which later standups read back. 21 weekdays or more → aged out: named once in the reply if it prints `yes`, else left out. An assignment, approval asked or source to-do never ages out.
   - Update PRs (Dependabot, Renovate), per active repo: `cd <it> && <this skill's base directory>/../../bin/host.sh` (it reads only the folder it runs in; a worktree session's own repo: in the worktree, as Claude Code blocks its main checkout; exit 2 → skip silently; exit 1 → `Not checked`, never ask), then that host file's `update PRs` (GitLab: `update MRs`) row, whatever `## Daily` names.
   - Their open PRs closest to merging: failing CI, changes requested, conflicts, approved.
   - Tickets assigned and not done, with status, by priority.

   The last day's Still to do joins these, never marked left over: already listed or aged out → skip; a PR or ticket no source lists → done or no longer theirs, so left out, unless that source hit its limit or wasn't reached; work with no PR or ticket → with their PRs, saying so.
4. Blockers: their other open PRs, not drafts, waiting on review; the last day's Blockers still true.
5. Write it per SKILL.md's Notes as `Standup`, asking nothing first. Reply: it, the note's path, each aged-out reply owed, linked, and each review filed away with their threads still unresolved on its PR.
