The review's file, `<repo>-<number>.md` in the `active/` of the folder `wbc vault records reviews` prints, `<repo>` that folder's name (its PR merged or closed → in `merged/` or `closed/` beside it). Below its frontmatter:

````
# [<PR|MR> <#|!><number>](<url>): <title>

Goal: <in short, what it solves, per its ticket and description>

Fit: <in short, whether it solves that well, in the repo's own style and no bigger than it needs to be>

Status: <request changes while a blocking finding is unfixed, posted or not; comment only while only non-blocking findings or threads needing a reply remain; else approve>

## 1. <issue|question> (blocking|non-blocking): <file>:<line>

proof: <ran | traced>: <evidence, one line>
possibly withdraw: <why, on one line>
walked: <YYYY-MM-DD>
reply to: <thread url>
linked: <thread url>
posted: <YYYY-MM-DD> <url>

Thread: <where it stands, in short>

The ask: <…>

<context>

To reproduce:

<the test or steps, then what happened against what should have>

Example:

```<lang>
<only with nothing to reproduce>
```

Reply draft: <the thread's next message>

Nothing to add: <why, in short>

## Not checked

- <repo, dependency or suspicion>: <why, and what would settle it>

## Resolved

### <N>. <heading> (resolved in <short sha>|thread resolved)

posted: <YYYY-MM-DD> <url>
resolve: <thread url>

## Withdrawn

### <N>. <heading>

## My notes
````

- Write only between the frontmatter and `## My notes`, both as `wbc vault new` made them; properties only through `wbc vault set` (`reviewed_at`: the head sha reviewed, every write; `status`: where the file sits, never the verdict); `## My notes` and below stay byte for byte.
- Reply draft, with `reply to:`, in place of the ask and all below it: plain sentences adding only what the thread lacks, with no `issue (blocking):` label.
- Goal, Fit and Status: rewritten every write from the open findings; none posts.
- `proof:` stays until a new proof replaces it. A change to what an entry would post, not lines or sha alone, drops its `walked:`. Only the user withdraws: moving a finding under `## Withdrawn`, or `withdraw <N>` (posted already → post.md's `## Once posted`).
- Lines and sections only when they apply.
