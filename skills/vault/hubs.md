Hubs for a saved record or text:

- Each thing it's about → `<this skill's base directory>/../../bin/vault-find.sh <name>` first, aliases included; a hub there with `status: replaced` → the hub its first line links, since a tidy merged them; none → `<this skill's base directory>/../../bin/vault-note.sh new`, then its opening sentence, `repos` and `tickets`.
- A thing that's an idea (`vault-find.sh` lists it as `idea`) is never a hub's subject, since it says what might be: a record gets `push <record> about [[<idea>]]`, the idea's own note, never a hub found or made for it. Text about one, with no record → a line on the idea's own note, with Edit, above `## Files`: `- <claim>, [[<today>]]`.
- A repo's hub is named by `<this skill's base directory>/../../bin/repo-name.sh`; a new one gets `origin` when `git config --get remote.origin.url` is non-empty.
- A feature is a ticket: its parent when it has one, else itself (`ticket` skill, view, only when its title or parent isn't known). Its hub is `<key> <title>`, a GitHub or GitLab issue's key being `<repo>-<number>`, since `#` can't sit in a note's name. `new` swaps the title's other such characters for spaces, so the hub's name is the one in the path it prints; look a hub up by its key.
- No ticket → no feature hub: the repos' hubs.
- Each fact that changes what a hub says → `vault-note.sh add <hub> Now` with `- <claim>, [[<record>]], <date>`, or `- <claim>, [[<today>]]` for text. A line it overturns is corrected in place, unless the user wrote it: then it stays, and the new line goes below.
- `verified` moves to today only once every claim about code on the hub holds, as in [lookup.md](lookup.md) step 3.
