A lookup, for a skill or a session:

1. `<this skill's base directory>/../../bin/vault-find.sh <name>…` for each thing asked about: repos, features, parts of the system, tools, people, tickets, ideas. Read the hubs first, then the records they link that bear on the question.
2. How fresh each claim is:
   - A claim about code: in its repo's checkout (the session's, or the `<this skill's base directory>/../../bin/related-repos.sh` path whose `origin` is that repo), `git fetch -q origin`, then `git log --first-parent --since="<verified> 00:00" --oneline origin/<default> -- <its files>`. No `origin` remote → skip `git fetch` and run `git log` against local `<default>` (an unborn repo with no commits yet → a lead to check). `<verified>` is the note's own property; `<default>` is `<this skill's base directory>/../../bin/default-branch.sh <checkout>`. `--first-parent` catches a branch merged after that date, and `00:00` the whole day. Nothing → it holds. Else, or no `verified`, or no checkout here → it's a lead to check, not a fact.
   - Any other claim: its date, for the reader to judge.
   - Anything the caller will change code on is checked against the code, whatever the note says: a note can be wrong in ways its date doesn't show.
3. A claim checked and found wrong → corrected on its hub in place, with today's date. Every claim about code on a note holds (unchanged, or checked) → `<this skill's base directory>/../../bin/vault-note.sh set <note> verified <today>`. Never after only some: one date covers the whole note.
4. Reply: hubs first, then records, each with its path, what it says in a line, and how fresh it is. A lookup says where to start, never where to stop: the caller still reads whatever else it would.
