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
3. Today, from `wbc day inbox`, its `##` headings dropped: `# For others` and `# Mine` become the two groups, each numbered from 1 straight through. Added, each with its skill's command:
   - Sources you read yourself: the mentions, threads, DMs and to-dos there awaiting them (never vault to-dos: longer-term) join For others after the reviews, with what each asks; a ticket joins Mine's.
   - Every reply owed in a conversation, those printed beneath a PR too, ends its why with `(since <month> <day>)`: the day `<this skill's base directory>/owed-since.sh <link>…` prints (one call for all; `new` → today), never the day the inbox gives, since later standups read it back. Its last column: `list` → listed; `name-once` → aged out, named once in the reply instead; `drop` → left out. An assignment, approval asked or source to-do gets no `(since …)` and never ages out.

   The last day's Still to do joins these, never marked left over: already listed or aged out → skip; a PR or ticket no source lists → done or no longer theirs, so left out, unless that source hit its limit or wasn't reached; work with no PR or ticket → with their PRs, saying so.
4. Blockers: the inbox's; the last day's Blockers still true.
5. Write it per SKILL.md's Notes as `Standup`. Reply: it, the note's path, each aged-out reply owed, linked, and each review filed away with their threads still unresolved on its PR.
