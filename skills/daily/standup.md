Standup, always in this format: every section, in this order, an empty one holding `- None`.

```
### Yesterday

- <thing done or decided: past tense, ≤15 words>

### Today

1. [<item>](<url>): <why it's there, ≤15 words>. `/wbc:<skill> <url | key>`

### Blockers

- <what's stuck, and who or what it waits on>
```

1. Gather from each source:
   - Waiting on the user: review requests, unanswered mentions, threads, DMs, to-dos.
   - Active repos, for the next two: `<this skill's base directory>/active-repos.sh`, one main checkout per line.
   - PRs they reviewed, and comments on their own PRs (each unresolved thread or comment whose last word isn't theirs → a reply owed, with what it asks): [reviews.md](reviews.md).
   - Update PRs (Dependabot, Renovate) in each active repo: [updates.md](updates.md).
   - Their open PRs/MRs: failing CI, changes requested, approved, conflicts; none of those and not a draft → waiting on review.
   - Tickets assigned to them and not done, with status.
   - The last day worked: the latest earlier EOD in the notes (≤7 days back). None → `<this skill's base directory>/sessions.sh <day>` for the last earlier day with sessions (≤7 days back), read into Done and Still to do as [eod.md](eod.md) steps 2–3 would write them.
2. Yesterday: that day's Done.
3. Today: everything waiting on the user, numbered, never checkboxes (the EOD, not ticks, records what got done).
   - Order: unblocking others first (reviews, re-reviewed PRs included, and replies owed), then update PRs, then their PRs closest to merging, then tickets by priority.
   - Reviews in merge order: [order.md](order.md).
   - Each item names the skill to start it with, a PR by its URL since this session may not be in its repo: `/wbc:review <url>`, `/wbc:build <url>`, `/wbc:plan ABC-123`.
   - That day's Still to do joins as ordinary items, never marked as left over, since it's all today's work: already gathered → nothing added; naming a PR or ticket no source lists → left out, since it's merged, closed or no longer theirs (that source hit its limit or wasn't reached → kept); work with no PR or ticket yet → with their PRs, saying it has no PR.
4. Blockers: their PRs waiting on review, and that day's Blockers still true.
5. Settle Today via `same-page`; show the changed standup in full outside it. Agreed → notes file set → write it per SKILL.md's Notes as `Standup`. Reply: the standup, and the notes path if written.
