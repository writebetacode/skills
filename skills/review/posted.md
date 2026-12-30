Asked to change or take back something on the PR already: only that, and only the user's own. The host only through `wbc` (`<this skill's base directory>/../../bin/wbc`), never its own tool: no command for it → say so; stop. The review's file is where [file.md](file.md) says, and changed per it; none → leave its parts out.

A comment's link: its finding's `posted:`, else from `wbc pr threads <pr>`.

- Reword: reply with the whole new comment as a quote block, its opening label kept; stop for the user's go. Then `wbc comment edit <link> --body-file <file>`, and the finding's text in the file to match.
- Withdraw or delete: being asked is the go. `wbc comment delete <link>`, then its finding under `## Withdrawn`, less its `posted:` line. Refused → its words; stop: `--leave-replies` only once they say to delete it even so.
- Reopen a thread: `wbc thread reopen <link>`, then its finding back out of `## Resolved`.
- Take back an approval or a request for changes: reply with the reason to give, which GitHub shows on the PR; stop for their go, unless they worded it. Then `wbc review dismiss <pr> --why '<reason>'`.

Reply: what changed, linked, and what `wbc` says still stands.
