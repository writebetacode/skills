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

reply to: <thread url>
posted: <YYYY-MM-DD> <url>
resolve: <thread url>

Reply draft: <thanks, and what the fix does; ≤2 sentences>

## Withdrawn

### <N>. <heading>

### <a 0's heading, unnumbered>

The ask: <the ask>

Not worth posting: <why, ≤15 words>

## My notes
````

Drafting a finding, a reply draft or a thank-you → [finding.md](finding.md). Writing the file → that, then [file-rules.md](file-rules.md).
