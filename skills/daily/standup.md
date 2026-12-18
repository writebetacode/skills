```
### Yesterday

#### For others

- <thing done or decided: past tense, ≤15 words>

#### Mine

- <thing done or decided: past tense, ≤15 words>

### Today

#### For others

1. [<item>](<url>): <why it's there, ≤15 words>. `/wbc:<skill> <url | key>`

#### Mine

1. [<item>](<url>): <why it's there, ≤15 words>. `/wbc:<skill> <url | key>`

### Blockers

- <what's stuck, and who or what it waits on>
```

A `####` group with nothing in it is left out, heading and all; an empty `###` section still says `- None`.

1. File away done reviews: `<this skill's base directory>/done-reviews.sh` (exit 2 → `Not checked: reviews: <why>`); the `vault` skill, save, on each file it printed as `filed`; each `kept` or `not-checked` line, said in the reply.
2. Yesterday: the last day worked, from `<this skill's base directory>/last-day.sh` (exit 1 → none this past week, said so; 2 → `Not checked: yesterday: <why>`): `<day> eod <note>` → that EOD's Done and Still to do, in SKILL.md's groups even when it has none; `<day> sessions` → `<this skill's base directory>/sessions.sh <day>`, read as [eod.md](eod.md) would, Still to do too.
3. Today, in SKILL.md's groups, each numbered from 1, in this order, each with its skill (`/wbc:review <url>`, `/wbc:build <url>`, `/wbc:plan ABC-123`):
   - Reviews, oldest PR first (`createdAt`, `created_at`): requested, or with pushes since their latest review, saying it needs another look.
   - Owed: mentions, threads, DMs and source to-dos awaiting them (never vault to-dos: longer-term), with what each asks. A reply owed in a conversation ends its why with `(since <month> <day>)`: the day `<this skill's base directory>/owed-since.sh <link>…` prints (one call for all; `new` → today), which later standups read back. Its last column: `list` → listed; `name-once` → aged out, named once in the reply instead; `drop` → left out. An assignment, approval asked or source to-do never ages out.
   - Update PRs (Dependabot, Renovate), first in Mine, since most merge once CI passes, whatever `## Daily` names: `<this skill's base directory>/update-prs.sh` prints one per line, `<checkout> <url> <title>`; `limit <checkout>` → `Not checked: <repo>: hit the list limit`; `not-checked <checkout>: <why>` → `Not checked: <repo>: <why>`, never asking.
   - Their open PRs closest to merging: failing CI, changes requested, conflicts, approved; on GitHub, each one's state and ticket from `<this skill's base directory>/pr-state.sh <url>…` (`not-checked` → `Not checked: <url>: <why>`); on GitLab, each one's ticket from the your-MRs list piped into `<this skill's base directory>/pr-ticket.sh`. A ticket heading a PR (SKILL.md's nesting) sits here in its PR's place, with the PR's command, and not again with the tickets. Each one's `threads` and `comments`, fetched: one unresolved whose last word isn't theirs is a reply owed there, `[<who>'s comment](<url>): <what it asks> (since <month> <day>)`, dated as Owed's are, never under Owed.
   - Tickets assigned and not done, with status, by priority.

   The last day's Still to do joins these, never marked left over: already listed or aged out → skip; a PR or ticket no source lists → done or no longer theirs, so left out, unless that source hit its limit or wasn't reached; work with no PR or ticket → with their PRs, saying so.
4. Blockers: their other open PRs, not drafts, waiting on review; the last day's Blockers still true.
5. Write it per SKILL.md's Notes as `Standup`, asking nothing first. Reply: it, the note's path, each aged-out reply owed, linked, and each review filed away with their threads still unresolved on its PR.
