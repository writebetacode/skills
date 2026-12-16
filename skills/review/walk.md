The walk: the user goes through every entry that would post, one per reply, so nothing posts that they haven't read, and they decide each withdrawal with its context in front of them.

Entries: in file order, each that [post.md](post.md)'s step 2 would send and that has no `walked:` line. None left → say how many will post and how many are withdrawn, and that "post it" sends them; stop.

Each reply, written through `voice`:

- `<N> of <total>: <heading>`.
- What it is and why it matters, in plain words from `summary:` and `matters:`; a Reply draft's: where its thread stands, from `Thread:`.
- `Possibly withdraw because <why>`, when it has `possibly withdraw:`.
- The body exactly as post.md would send it, without its `<!-- review:<N> -->` marker, as a quote block.
- Last line: `Keep, edit or withdraw?`

Their answer:

- Keep (or next, or fine) → `walked: <YYYY-MM-DD>` under the entry's other note lines; the next entry.
- An edit → make it in the entry's ask, context, Example or Reply draft, as they worded it; show the entry again; wait.
- Withdraw → move it under `## Withdrawn`, per [file.md](file.md); the next entry.
- "Post it" → [post.md](post.md), unwalked entries included: saying it is their go.
- A question about it → answer from the code and the proof, then ask again.

A local review the user started has no file: the entries are its findings, numbered, the body its ask, context and Example. Keep → the next; an edit → change it as shown, wait; withdraw → drop it. After the last: the kept findings, numbered, for the user to act on. Nothing posts.
