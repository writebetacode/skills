Standup, always in this format: every section, in this order, an empty one holding `- None`.

```
### Yesterday

- <thing done or decided: past tense, ≤15 words>

### Today

1. [<item>](<url>): <why it's there, ≤15 words>. `/wbc:<skill> <url | key>`

### Blockers

- <what's stuck, and who or what it waits on>
```

1. Gather, per SKILL.md's Sources and the host files it names; active repos: `<this skill's base directory>/active-repos.sh`, one main checkout per line.
   - Waiting on the user: review requests, unanswered mentions, threads, DMs, source to-dos (never vault to-dos: longer-term, not today's).
   - PRs they reviewed with pushes since their latest review.
   - Their open PRs: failing CI, changes requested, approved, conflicts; none of those and not a draft → waiting on review. On each, every unresolved thread or general comment whose last word isn't theirs → a reply owed, with what it asks.
   - Update PRs (Dependabot, Renovate) in each active repo.
   - Tickets assigned to them and not done, with status.
   - The last day worked, ≤7 days back: the latest earlier EOD in the day notes; none → `<this skill's base directory>/sessions.sh <day>` for the last earlier day with sessions, read into Done and Still to do as [eod.md](eod.md) steps 2–3 would write them.
2. File away done reviews: in each active repo, each file in `<<this skill's base directory>/../../bin/record-dir.sh reviews <checkout>>/active/` (exits 2 → `Not checked: <repo>: <its words>`). Its PR is the link on its title line (`grep -m1 '^# '`): never read the rest, since it's `review`'s. Merged or closed → `<this skill's base directory>/../../bin/vault-note.sh move <file> <merged/ or closed/ beside active/>`, then `vault-note.sh set <its new path> status merged` or `closed`; `git -C <it> worktree remove <it>`, never `--force` (one with changes stays, said), for `${TMPDIR:-/tmp}/review-<repo>-<number>` there; remove `${TMPDIR:-/tmp}/review-post-<repo>-<number>/`. Then the `vault` skill, save, on the moved file; a merge also hands its feature's hub one line: what merged, the PR's full link, the date (an `opened` line for that PR → updated in place).
3. Yesterday: that day's Done.
4. Today, numbered, never checkboxes (the EOD, not ticks, records what got done): reviews and replies owed first, then update PRs, then their PRs closest to merging, then tickets by priority. Each item names the skill that starts it, a PR by its URL since this session may not be in its repo: `/wbc:review <url>`, `/wbc:build <url>`, `/wbc:plan ABC-123`.
   - Reviews: requests and PRs with new pushes since their review, oldest PR first (GitHub `createdAt`, GitLab `created_at`), each `/wbc:review <url>`, the latter saying it needs another look.
   - A reply owed in a conversation (mention, thread, DM, comment): `<this skill's base directory>/owed-since.sh <link>…`, every one in one call (exit 2 → `Not checked: replies owed: <its words>`). Each is listed with `(since <month> <day>)` after its why, from the day the script prints (`new` → today): later standups read it back from that line. 21 weekdays or more → aged out, since by then the asker has moved on: named once, in the reply, when the script prints `yes` (the last standup still listed it), else left out. Others (an assignment, an approval asked, a source to-do) never age out.
   - The last day worked's Still to do joins as ordinary items, never marked as left over: already gathered, or a reply aged out → nothing added; naming a PR or ticket no source lists → left out, since it's merged, closed or no longer theirs (that source hit its limit or wasn't reached → kept); work with no PR or ticket yet → with their PRs, saying it has no PR.
5. Blockers: their PRs waiting on review, and that day's Blockers still true.
6. Write it per SKILL.md's Notes as `Standup`; the user asks for changes after. Reply: the standup, the note's path if written, each reply owed named as aged out, linked, and each review filed away, with their threads still unresolved on its PR.
