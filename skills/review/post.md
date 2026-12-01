Head ≠ `reviewed at`, or a thread change the file lacks → re-review; stop for the user. Else one `batch`: each `## <N>.` finding without `linked:`, `posted:` or `Nothing to add:`, on its line (not in the diff → unanchored, linking its `file:line`), or, where `reply to:`, its Reply draft as a reply; plus each other Reply draft. Bodies and JSON in files under `${TMPDIR:-/tmp}`; check each holds what it should before sending. Approve or request changes only when named. Nothing else, since only what the user saw in the file posts: no summary, overview or counts. Under each sent finding: `posted: <YYYY-MM-DD> <url the host returned, if any>`; drop sent drafts. A send fails → mark what did send `posted:` first, then report; stop: left unmarked, the next post sends it again. Then `git worktree remove` each worktree this review made, related repos' too (`git worktree list`).

Comment body:

```
<!-- review:<N> -->
<label> (<decoration>): <the ask>

<summary>

<example, if any>
```

Reply body: `<!-- review:<N> -->`, then the Reply draft.
