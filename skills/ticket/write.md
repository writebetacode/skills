With `<this skill's base directory>/../../bin/wbc`, each body in a temp file outside the repo:

- `wbc ticket create --title '<title>' --body-file <file> [--type <Jira type>] [--label <label>]… [--parent <key>] [--blocks <key>]… [--blocked-by <key>]… [--related <key>]…`: assigned to the user; `--in` as for `find`.
- `wbc ticket edit <key | link> [--title '<title>'] [--body-file <the whole new body>] [--type <Jira type>] [--label <label>]… [--unlabel <label>]… [--assign <login | me>]… [--unassign <login | me>]…`
- `wbc ticket comment <key | link> --body-file <file>`
- `wbc comment edit <comment's link> --body-file <the whole new comment>`, `wbc comment delete <comment's link> [--leave-replies]`: only the user's own, its link from `wbc ticket view <key> --comments`.
- `wbc ticket move <key | link> close|reopen|'<status>' [--duplicate-of <key>]`
- `wbc ticket link <key | link> blocks|blocked-by|related|parent <key | link> [--remove]`

Before each create, search for it (`wbc ticket find '<its 2–3 telling words>' --state all`, the create's `--in`), skipping tickets this request names or files. Closest match open and the same → comment the new case there, changing nothing else; file nothing. Closed, or only related → file with `--related <its key>`; so too when the comment is refused. Search failed → file, giving its error.

A comment that's up, to reword → reply with the whole new comment as a quote block and stop for the user's go, since people may have read the old one. To delete → being asked is the go; refused because others wrote after it → say who and what they said; stop. `--leave-replies` only once the user says to delete it even so.

Links and labels only when asked, plus the match's and a new child's parent. One the tracker lacks or refuses, `wbc` writes in the body, saying so.

Write only to a ticket named or matched, one per command; never delete one. Edits change only what's named: a body → `view` it, change that part. No AI attribution. Reply: what you did, linking each ticket touched.

Vault (skip only when `<this skill's base directory>/../../bin/wbc vault root` says none is set): `vault` skill: save, for each record written, moved or finished and each fact that changes what a hub says. Its rules already in context → follow them; don't invoke it again.

After a create or link: the ticket's full link and title onto its feature's hub, the link in its `tickets` too. Nothing else saves.
