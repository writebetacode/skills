## Threads

Each unresolved thread, anyone's, is one finding, never with `possibly withdraw:`; ours carry `<!-- review:<N> -->`; a finding posted unanchored has the general comments after it as its thread. `Thread:` says where it stands, each point checked at the head. A draft making its point is that finding, `reply to:` it. Unposted, or replied to since ours → a `Reply draft:` of only what moves it on; nothing does → `Nothing to add: <why>`. A resolved thread whose problem is still in the code, not explained away → a new finding linking it; else `linked:`. A finding whose thread was resolved → `## Resolved`.

## Walk

One entry per reply, so nothing posts unread: in file order, each Post's step 2 would send, without `walked:`. None left → say how many will post and how many are withdrawn, and that "post it" sends them; stop.

Each: `<N> of <total>: <heading>`; what it is and why it matters, in plain words (a Reply draft: where its thread stands); `Possibly withdraw because <why>` if it has that line; the body as it would post, marker aside, as a quote block; last, `Keep, edit or withdraw?`. Keep → `walked: <YYYY-MM-DD>`; an edit → made as worded, shown again; withdraw → under `## Withdrawn`; "post it" → post, unwalked entries included.

Local: its findings are the entries; withdraw drops one. After the last, the kept findings, numbered.

## Post

1. Head ≠ `reviewed_at`, or a thread change the file lacks → re-review first. It changed what step 2 sends → walk only the changed entries, naming any gone; stop for a new "post it".
2. One `batch`: each `## <N>.` finding without `linked:`, `posted:` or `Nothing to add:`, on its line (not in the diff → unanchored, linking its `file:line`), or with `reply to:`, its Reply draft as a reply; then each other open entry's Reply draft. Nothing under Resolved or Withdrawn posts; nothing to send → step 4. Bodies and JSON as files under `${TMPDIR:-/tmp}/review-post-<repo>-<number>/`. Approve or request changes only when the user's message says so. Nothing else posts: no summary, overview or counts.
3. Under each sent: `posted: <YYYY-MM-DD> <url the host returned, if any>`; drop sent drafts. A send fails → mark what sent, report; stop.
4. Each `resolve:` → `resolve` its thread and drop the line, unless that fails (report it). Never resolve a thread someone else opened.
5. Remove this review's worktree.

Comment body:

```
<!-- review:<N> -->
<label> (<decoration>): <the ask>

<context>

<example, if any>
```

Reply body: `<!-- review:<N> -->`, then the Reply draft.
