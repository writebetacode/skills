The review file, below its frontmatter:

````
# [<PR|MR> <#|!><number>](<url>): <title>

Goal: <what it solves, per its ticket and description; 1–2 sentences>

Fit: <whether it solves that well, in the repo's own style; 1–2 sentences>

Status: <request changes while a blocking finding is unfixed, posted or not; comment only while only non-blocking findings or threads needing a reply remain; else approve>

## 1. <issue|question> (blocking|non-blocking): <file>:<line>

proof: <the checker's verdict>: <its evidence, one line>
possibly withdraw: <why, one sentence>
walked: <YYYY-MM-DD>
reply to: <thread url>
linked: <thread url>
posted: <YYYY-MM-DD> <url>

Thread: <where it stands, ≤3 sentences>

The ask: <…>

<context>

Example:

```<lang>
<the problem reproduced>
```

Reply draft: <the thread's next message, ≤4 sentences>

Nothing to add: <why, ≤15 words>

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

- Write only between the frontmatter and `## My notes`, both as `vault-note.sh new` made them; properties only through `vault-note.sh set` (`reviewed_at`: the head sha, every write; `status`: where the file sits, never the verdict); `## My notes` and below stay byte for byte.
- Reply draft, with `reply to:`, in place of the ask, context and Example: plain sentences adding only what the thread lacks: ✗ `issue (blocking): Does this still race?` ✓ `Still seeing this at abc123: two saves landing together both write.`
- Goal, Fit and Status: rewritten every write from the open findings; none posts.
- `proof:` stays until a new proof replaces it. A change to what an entry would post, not lines or sha alone, drops its `walked:`. Only the user withdraws: moving a finding under `## Withdrawn`, or `withdraw <N>`.
- Lines and sections only when they apply.
