Titles, bodies, edits and comments: per [templates.md](templates.md), what and why only.

Links (parent, blocks, blocked by, related): native where the tracker file has a command; else, or when native is rejected, a line at the body's end: `Parent: #40`, `Blocked by: #50`, `Blocks: #53`, `Related: #47`. Building out a parent's children → every child gets its parent. A related link [match.md](match.md) calls for needs no asking. Else links and labels only when asked.

- Draft from the request and context, and write directly: a draft first only when asked. Ask only for a required field you can't derive (Jira project key, type); never invent one.
- New tickets: assigned to the user; refused only for that → create unassigned, saying so.
- Edits: change only what's named; keep the rest byte-for-byte.
- Bodies and comments → temp file outside the repo.
- One named ticket per write (the match [match.md](match.md) finds counts as named): never delete, never write via a query or filter, which can reach tickets nobody named.
- After a write, show its key or number and URL.
- No AI attribution: teammates read the ticket as the user's, and the commits already credit the model.

Vault (a `## Vault` section in the loaded `~/.claude/CLAUDE.md`; none → skip): `vault` skill, save, for each record written, moved or finished and each fact that changes what a hub says. Its rules already in context → follow them; don't invoke it again.

After a create or a link: save the ticket's full link and title onto its feature's hub (its parent's; none → its own, made if missing), the link in its `tickets` too. If a ticket gets a new parent and already has its own hub → mark that old hub `status: replaced` with a line linking to the parent's hub. Other writes and reads (list, search, view) save nothing: only filing and linking change which tickets make up a feature.
