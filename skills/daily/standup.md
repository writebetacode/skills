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
   - Waiting on the user: review requests, unanswered mentions, threads, DMs, source to-dos (never vault to-dos, which are longer-term items separate from `daily`).
   - Active repos, for the next two: `<this skill's base directory>/active-repos.sh`, one main checkout per line.
   - PRs they reviewed, and comments on their own PRs (each unresolved thread or comment whose last word isn't theirs → a reply owed, with what it asks): [reviews.md](reviews.md).
   - Update PRs (Dependabot, Renovate) in each active repo: [updates.md](updates.md).
   - Their open PRs/MRs: failing CI, changes requested, approved, conflicts; none of those and not a draft → waiting on review.
   - Tickets assigned to them and not done, with status.
   - The last day worked, ≤7 days back: the latest earlier EOD in the day notes; none → `<this skill's base directory>/sessions.sh <day>` for the last earlier day with sessions, read into Done and Still to do as [eod.md](eod.md) steps 2–3 would write them.
2. Yesterday: that day's Done.
3. Today: everything waiting on the user, per [today.md](today.md).
4. Blockers: their PRs waiting on review, and that day's Blockers still true.
5. Before Today's first `same-page` round, list each reply owed that aged out (over 14 days quiet), linked, so the user can bring one back before anything's written. Settle Today via `same-page`; show the changed standup in full outside it. Agreed → write it per SKILL.md's Notes as `Standup`. Reply: the standup, the note's path if written, those replies again, and each PR filed away, with the user's open threads on it.
