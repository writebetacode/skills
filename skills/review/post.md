1. Head ≠ the file's `reviewed_at`, or a thread change the file lacks → [changed.md](changed.md) first.
2. One `batch`:
   - each `## <N>.` finding without `linked:`, `posted:` or `Nothing to add:`, on its line (not in the diff → unanchored, linking its `file:line`), or, where `reply to:`, its Reply draft as a reply;
   - each other Reply draft.

   Bodies and JSON in files under `${TMPDIR:-/tmp}/review-post-<repo>-<number>/`; check each holds what it should before sending. Approve or request changes only when the user's message names it: the file's `Status:` line never does. Nothing else, since only what the user saw in the file posts: no summary, overview or counts, and never a finding's `summary:`, `matters:`, `proof:` or `possibly withdraw:` lines, which are the agent's notes.
3. Under each sent finding: `posted: <YYYY-MM-DD> <url the host returned, if any>`; drop sent drafts. A send fails → mark what did send `posted:` first, with `resolve: <thread url>` under each thank-you sent, then report; stop: left unmarked, the next post sends it again.
4. Each thank-you sent (a Reply draft under `## Resolved` whose entry has no `Thread:` line) → `resolve` its thread, resolved before the post or not, since GitLab reopens a thread when a draft reply to it is published (an unanchored GitHub finding has no thread to resolve: leave the reply alone). One fails → report it and add `resolve: <thread url>` under its entry; each later post first resolves those, dropping the line. The host refuses for lack of rights → say so, no `resolve:` line: the reply stands alone. Never a thread someone else opened: its opener decides when it's settled.
5. Then remove each worktree this review made, related repos' too: `git -C <it> worktree remove <it>`, since only its own repo knows it.

Comment body:

```
<!-- review:<N> -->
<label> (<decoration>): <the ask>

<context>

<example, if any>
```

Reply body: `<!-- review:<N> -->`, then the Reply draft.
