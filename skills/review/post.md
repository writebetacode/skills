## Threads

Each unresolved thread, anyone's, is one finding, never with `possibly withdraw:`, holding its URL: `reply to:` it, or `posted:` on ours (their comments carry `<!-- review:<N> -->`); a finding posted unanchored has the general comments after it as its thread. `Thread:` says where it stands, each point settled by you at the head: run in the drafter's throwaway copy where a run can (no draft this time → a copy of your own, made and removed the same way), else traced, with `proof:`. A point that doesn't hold → `Thread:` says so; the finding is never dropped. A draft making its point is that finding. Unposted, or replied to since ours → a `Reply draft:` of only what moves it on; nothing does → `Nothing to add: <why>`. A resolved thread whose problem is still in the code, not explained away → a new finding linking it; else `linked:`. A finding whose thread was resolved → `## Resolved`.

## Walk

One entry per reply: those `<this skill's base directory>/../../bin/wbc review list <file>` prints, in order, minus the `walked` ones. None left → say how many will post and how many are withdrawn, and that "post it" sends them; stop.

Each: `<N> of <total>: <heading>`; what it is and why it matters, in plain words (a Reply draft: where its thread stands); `Possibly withdraw because <why>` if it has that line; what it would post, word for word, as a quote block; last, `Keep, edit or withdraw?`. Keep → `walked: <YYYY-MM-DD>`; an edit → made as worded, shown again; withdraw → under `## Withdrawn`; "post it" → post, unwalked entries included.

Local: its findings are the entries; withdraw drops one. After the last, the kept findings, numbered.

## Post

1. Head ≠ `reviewed_at`, or a thread change the file lacks → re-review first. It changed what step 2 sends → walk only the changed entries, naming any gone; stop for a new "post it".
2. `<this skill's base directory>/../../bin/wbc review post <file>`, plus `--approve` or `--request-changes` only when the user's message says so. It sends what `wbc review list` shows, marks each in the file, resolves the threads its `resolve:` lines name and removes the review's copy of the code. Nothing else posts: no summary, overview or counts.
3. Entries it can't read → fix them; rerun. Any other exit 1 → report what went and what didn't, in its words; stop, never sending one another way.

## Once posted

Asked to change or take back something on the PR already: do only that, and only to the user's own. `wbc` is `<this skill's base directory>/../../bin/wbc`; never the host's own tool: no command for it → say so; stop. The review's file is where [pr-review.md](pr-review.md)'s `File:` line says, changed per [file.md](file.md); none → leave its parts out.

A comment's link: its finding's `posted:`, else in what `wbc pr threads <pr>` prints.

- Reword: reply with the whole new comment as a quote block, its opening label kept, and stop for the user's go, since people may have read the old one. Then `wbc comment edit <link> --body-file <file>`, and the finding's text in the file to match.
- Withdraw or delete: being asked is the go. `wbc comment delete <link>`, then its finding under `## Withdrawn`, less its `posted:` line. Refused because others wrote after it → say who and what they said, and offer a reply in the thread saying it's withdrawn; stop. `--leave-replies` only once they say to delete it even so.
- Reopen a thread: `wbc thread reopen <link>`, then its finding back out of `## Resolved`.
- Take back an approval or a request for changes: reply with the reason to give, which GitHub shows on the PR, and stop for their go, unless they worded it. Then `wbc review dismiss <pr> --why '<reason>'`.

Reply: what changed, linked, and what `wbc` says still stands.
