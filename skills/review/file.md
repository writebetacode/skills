The review file:

````
---
type: review
status: active
repos: []
tickets: []
about: []
day: []
reviewed_at: <head sha>
created: <YYYY-MM-DD>
updated: <YYYY-MM-DD>
---

# [<PR|MR> <#|!><number>](<url>): <title>

Goal: <what the PR is trying to solve, from its ticket and description; 1–2 sentences>

Fit: <whether it solves that well, in the repo's own style; 1–2 sentences>

Status: <approve | comment only | request changes>

## 1. <issue|question> (blocking|non-blocking): <file>:<line>

summary: <the finding in plain words, one line>
matters: <what leaving it breaks, and for whom, or what it costs; one line>
proof: <the checker's verdict>: <its evidence, one line>
possibly withdraw: <why, one sentence>
walked: <YYYY-MM-DD>
reply to: <thread url>
linked: <thread url>
posted: <YYYY-MM-DD> <url>

Thread: <where it stands: who raised what, the latest word, what the head changed; ≤3 sentences>

The ask: <what you noticed, then one question about it; a known way forward asked or offered, never ordered>

<the context: ≤4 short sentences>

Example:

```<lang>
<the problem reproduced, as an issue would show it>
```

Reply draft: <≤4 sentences>

Nothing to add: <why, ≤15 words; in place of what would post next>

## Not checked

- <repo or dependency>: <why>

## Resolved

### <N>. <heading> (resolved in <short sha>|thread resolved)

walked: <YYYY-MM-DD>
reply to: <thread url>
posted: <YYYY-MM-DD> <url>
resolve: <thread url>

Reply draft: <thanks, and what the fix does; ≤2 sentences>

## Withdrawn

### <N>. <heading>

## My notes
````

- Frontmatter and `## My notes`: from the review template `<this skill's base directory>/../../bin/vault-note.sh new` used, the vault's or the preset, so they may differ from these. `status` is where the file sits, never the verdict. A write fills only what's between them: properties change only through `vault-note.sh set` (`reviewed_at`: the head sha, every write); `## My notes` and all below it stay byte for byte, being the user's. An older file, with a `<!-- reviewed at <sha> -->` line and no `reviewed_at`: read that sha, then write it whole in this form, without the line, keeping its properties.
- Context: the author knows their change, not your trace, so give what they'd otherwise have to find again: the case that triggers it, what happens then and to whom, and what you compared it with (a caller, its peers, the spec's line, an AC), each named and linked. Never restate the ask; none only when the ask already says all of it.
  - ✗ ``The ask: `retryAfter` is in seconds now. Should the web client change with it?``, with nothing after it
  - ✓ ``The ask: `retryAfter` now comes back in seconds, and [web's backoff](<permalink>) still reads it as milliseconds. Should the client change in this PR?``, then ``After a 429 with `retryAfter: 30`, web retries after 30 ms, not 30 s, so a rate-limited user stays blocked. [The API spec](<permalink>) still says milliseconds.``
- Reply draft: the thread's next message, in plain sentences, adding only context it lacks; with `reply to:`, in place of The ask, context and Example. ✗ `issue (blocking): Does this still race?` ✓ `Still seeing this at abc123: two saves landing together both write.`
- Goal, Fit, Status: rewritten on every write, Fit and Status from the file's open findings as written: none under `## Resolved` or `## Withdrawn` counts. Status: `request changes` while a blocking finding is unfixed, posted or not; `comment only` when only non-blocking findings or open threads needing a reply remain; else `approve` (a thank-you never changes it). Goal, Fit and Status never post, and Status never approves or requests changes.
- `summary:`, `matters:`, `proof:`, `possibly withdraw:`: the agent's notes, which the walk shows and nothing posts. The file is written for the agent first: the user reads it through the walk. `proof:` goes on each finding step 6 proved, kept through re-reviews until a new proof replaces it; `possibly withdraw:` only per SKILL.md's step 4.
- `walked:`: the day the user went through the entry in [walk.md](walk.md)'s walk; anything that changes what it would post drops it, so it comes up again.
- Example: whenever code makes the claim harder to misread. `reply to:`, `linked:`, `posted:`, `resolve:`, `Thread:`, Reply draft, Nothing to add, empty sections: only when they apply.
- Links, below the heading, only to what the author would open: each a `permalink` from the host's table, at the head sha (a related repo's: its `origin/<default>` sha, under `origin`'s web URL), on the words that name it, never an added citation: ✗ `the spec (:248, :254-:258)` ✓ `the spec's [1-hour session rule](<permalink>)`, `[requireUser()](<permalink>)`. Code only the base has: plain `file:line`.
- Only the user withdraws: by moving a finding under `## Withdrawn`, or by `withdraw <N>`. An older file's unnumbered entries there, with `Not worth posting:`, stay as they are. Under Resolved only a thank-you's Reply draft posts; nothing under Withdrawn does.
