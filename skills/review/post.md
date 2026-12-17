## Threads

Each unresolved thread, anyone's, is one finding, never with `possibly withdraw:`, holding its URL: `reply to:` it, or `posted:` on ours (their comments carry `<!-- review:<N> -->`); a finding posted unanchored has the general comments after it as its thread. `Thread:` says where it stands, each point checked at the head. A draft making its point is that finding. Unposted, or replied to since ours → a `Reply draft:` of only what moves it on; nothing does → `Nothing to add: <why>`. A resolved thread whose problem is still in the code, not explained away → a new finding linking it; else `linked:`. A finding whose thread was resolved → `## Resolved`.

## Walk

One entry per reply, so nothing posts unread: the lines `<this skill's base directory>/to-post.sh <file> <base> <head>` prints, in order, minus those marked `walked`. None left → say how many will post and how many are withdrawn, and that "post it" sends them; stop.

Each: `<N> of <total>: <heading>`; what it is and why it matters, in plain words (a Reply draft: where its thread stands); `Possibly withdraw because <why>` if it has that line; the body file it names, marker aside, as a quote block; last, `Keep, edit or withdraw?`. Keep → `walked: <YYYY-MM-DD>`; an edit → made as worded, shown again; withdraw → under `## Withdrawn`; "post it" → post, unwalked entries included.

Local: its findings are the entries; withdraw drops one. After the last, the kept findings, numbered.

## Post

1. Head ≠ `reviewed_at`, or a thread change the file lacks → re-review first. It changed what step 2 sends → walk only the changed entries, naming any gone; stop for a new "post it".
2. `<this skill's base directory>/to-post.sh <file> <base> <head> --json <APPROVE | REQUEST_CHANGES, only when the user's message says so; else COMMENT>` (exit 1 → fix the entries it names; rerun). Its `comment` lines go in one `batch` (GitHub: the `batch.json` it printed; GitLab: a `draft` each, `--old-line` for `LEFT`); then each `unanchored` one as a general comment, then each `reply` to its thread; each body as the file it names. Nothing printed but the JSON → step 4. Nothing else posts: no summary, overview or counts.
3. Under each sent: `posted: <YYYY-MM-DD> <url the host returned, if any>`; drop sent drafts. A send fails → mark what sent, report; stop.
4. Each `resolve:` → `resolve` its thread and drop the line, unless that fails (report it). Never resolve a thread someone else opened.
5. Remove this review's worktree.
