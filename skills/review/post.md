## Threads

Each unresolved thread, any author's, gets one finding, never with `possibly withdraw:` (ours carry `<!-- review:<N> -->`; a re-review updates it). A finding posted unanchored → the general comments after it are its thread.

- Read the whole conversation and check each point at the head; `Thread:` says where it stands.
- A draft making its point → that one, `reply to:` it.
- Then only what moves it on (a claim confirmed or refuted, a fix at the head, what's still open): unposted, or replies after ours → `Reply draft:`; nothing → `Nothing to add: <why>`.
- A resolved thread whose problem is still in the code, not explained away → a new finding, its context linking the thread; explained away → `linked:`.
- A finding whose thread is resolved → `## Resolved`.

## Walk

The user goes through every entry that would post, one per reply, so nothing posts unread and each withdrawal is decided with its context in view. Entries: in file order, each step 2 below would send, without `walked:`. None left → say how many will post and how many are withdrawn, and that "post it" sends them; stop.

Each reply: `<N> of <total>: <heading>`; what it is and why it matters, in plain words from its comment (a Reply draft: where its thread stands); `Possibly withdraw because <why>` when it has that line; the body exactly as it would post, without its marker, as a quote block; last line `Keep, edit or withdraw?`. Their answer:

- Keep (or next, fine) → `walked: <YYYY-MM-DD>` under its note lines; next.
- An edit → made as they worded it; show it again; wait.
- Withdraw → under `## Withdrawn`; next.
- "Post it" → post, unwalked entries included: saying it is their go.
- A question → answer from the code and the proof; ask again.

Local, with no file: the entries are its findings, the body their ask, context and Example; withdraw drops one. After the last, the kept findings, numbered, for the user to act on.

## Post

1. Head ≠ the file's `reviewed_at`, or a thread change the file lacks → re-review first. That changed what step 2 sends (added, reworded or gone; lines or sha alone don't count) → drop `walked:` from each changed entry, walk only those, naming any gone, and stop for a new "post it". Else, nothing changed since → post on: what they said to post stands.
2. One `batch`: each `## <N>.` finding without `linked:`, `posted:` or `Nothing to add:`, on its line (not in the diff → unanchored, linking its `file:line`), or, with `reply to:`, its Reply draft as a reply; then each other Reply draft. Bodies and JSON in files under `${TMPDIR:-/tmp}/review-post-<repo>-<number>/`, each checked before sending. Approve or request changes only when the user's message says so. Nothing else posts, since only what the user saw does: no summary, overview or counts. Nothing to send → step 4.
3. Under each sent: `posted: <YYYY-MM-DD> <url the host returned, if any>`; drop sent drafts. A send fails → mark what sent first, then report; stop: an unmarked one would send again.
4. Each `resolve:` line → `resolve` that thread and drop the line. One fails → report it, keeping the line for the next post. The host refuses for lack of rights → say so; drop the line. Never resolve a thread someone else opened: its opener decides when it's settled.
5. Remove each worktree this review made, related repos' too: `git -C <it> worktree remove <it>`.

Comment body:

```
<!-- review:<N> -->
<label> (<decoration>): <the ask>

<context>

<example, if any>
```

Reply body: `<!-- review:<N> -->`, then the Reply draft.
