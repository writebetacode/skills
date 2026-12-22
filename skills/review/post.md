## Threads

Each unresolved thread, anyone's, is one finding, never with `possibly withdraw:`, holding its URL: `reply to:` it, or `posted:` on ours (their comments carry `<!-- review:<N> -->`); a finding posted unanchored has the general comments after it as its thread. `Thread:` says where it stands, each point checked at the head. A draft making its point is that finding. Unposted, or replied to since ours → a `Reply draft:` of only what moves it on; nothing does → `Nothing to add: <why>`. A resolved thread whose problem is still in the code, not explained away → a new finding linking it; else `linked:`. A finding whose thread was resolved → `## Resolved`.

## Walk

One entry per reply, so nothing posts unread: those `<this skill's base directory>/../../bin/wbc review list <file>` prints, in order, minus the `walked` ones. None left → say how many will post and how many are withdrawn, and that "post it" sends them; stop.

Each: `<N> of <total>: <heading>`; what it is and why it matters, in plain words (a Reply draft: where its thread stands); `Possibly withdraw because <why>` if it has that line; what it would post, word for word, as a quote block; last, `Keep, edit or withdraw?`. Keep → `walked: <YYYY-MM-DD>`; an edit → made as worded, shown again; withdraw → under `## Withdrawn`; "post it" → post, unwalked entries included.

Local: its findings are the entries; withdraw drops one. After the last, the kept findings, numbered.

## Post

1. Head ≠ `reviewed_at`, or a thread change the file lacks → re-review first. It changed what step 2 sends → walk only the changed entries, naming any gone; stop for a new "post it".
2. `<this skill's base directory>/../../bin/wbc review post <file>`, plus `--approve` or `--request-changes` only when the user's message says so. It sends what `wbc review list` shows and nothing else, marks each in the file, resolves the user's own threads its `resolve:` lines name and removes the review's copy of the code. Nothing else posts: no summary, overview or counts.
3. Entries it can't read → fix them; rerun. Any other exit 1 → report what went and what didn't, in its words; stop, never sending one another way.
