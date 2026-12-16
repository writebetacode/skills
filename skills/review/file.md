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

proof: <the checker's verdict>: <its evidence, one line>
possibly withdraw: <why, one sentence>
walked: <YYYY-MM-DD>
reply to: <thread url>
linked: <thread url>
posted: <YYYY-MM-DD> <url>

Thread: <where it stands: who raised what, the latest word, what the head changed; ≤3 sentences>

The ask: <…>

<context>

Example:

```<lang>
<the problem reproduced>
```

Reply draft: <the thread's next message, ≤4 sentences>

Nothing to add: <why, ≤15 words; in place of what would post next>

## Not checked

- <repo or dependency>: <why>

## Resolved

### <N>. <heading> (resolved in <short sha>|thread resolved)

posted: <YYYY-MM-DD> <url>
resolve: <thread url>

## Withdrawn

### <N>. <heading>

## My notes
````

- Frontmatter and `## My notes` come from the template `vault-note.sh new` used, the vault's or the preset, so they may differ from these. `status` is where the file sits, never the verdict. A write fills only what's between them: properties change only through `vault-note.sh set` (`reviewed_at`: the head sha, every write); `## My notes` and all below it stay byte for byte, being the user's.
- The ask, context and Example: as [rules.md](rules.md) has them. Reply draft: the thread's next message, plain sentences adding only what it lacks, with `reply to:` in place of the ask, context and Example: ✗ `issue (blocking): Does this still race?` ✓ `Still seeing this at abc123: two saves landing together both write.`
- Goal, Fit, Status: rewritten every write, Fit and Status from the open findings as written (none under `## Resolved` or `## Withdrawn`). Status: `request changes` while a blocking finding is unfixed, posted or not; `comment only` while only non-blocking findings or threads needing a reply remain; else `approve`. None of the three posts, and Status never approves or requests changes.
- `proof:` and `possibly withdraw:` are notes for the walk; nothing posts them. `proof:` stays through re-reviews until a new proof replaces it.
- `walked:`: the day the user went through the entry; whatever changes what it would post drops it, so it comes up again.
- `resolve:`: our posted finding the code fixed, whose thread is still open; posting resolves it and drops the line.
- Lines and sections only when they apply.
- Only the user withdraws: by moving a finding under `## Withdrawn`, or `withdraw <N>`. Nothing under Resolved or Withdrawn posts.
