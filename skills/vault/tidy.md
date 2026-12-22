A tidy:

1. `<this skill's base directory>/../../bin/vault-check.sh`, with no note.
2. Agents' lines → fixed; before each change to the user's (any note without `## My notes` is all theirs), ask (`same-page`); under `## My notes` → said, left.
3. Per finding:
   - `unresolved <note> <link>` → the note it clearly meant; else ask once per link, however many notes hold it: needs a hub (made per [save.md](save.md) step 4), or deleted? Deleted → the link becomes its plain name.
   - `orphan <note>` → push the hub of what it's about, found or made, to its `about` (a repo's: `repos`); an idea, or unclear → said, left.
   - `duplicate <a> <b>` → ask which stays; the other's `## Now` lines join it, and the other gets `status: replaced` and a first line linking it.
   - `tag <a> <b>` → the spelling more notes use, everywhere.
   - `stale <hub> <date>` → each claim about code, in its repo's checkout (the session's, or the path `<this skill's base directory>/../../bin/wbc repo related --origin <its hub's origin>` prints): `git fetch -q origin`, then `git log --first-parent --since="<verified> 00:00" --oneline origin/<default> -- <its files>` (`<default>`: `<this skill's base directory>/../../bin/wbc repo default-branch <checkout>`; no `origin` → local `<default>`, no fetch). Nothing → it holds; else read the code: wrong → corrected, dated today; uncheckable → said, left. All code claims hold → `<this skill's base directory>/../../bin/vault-note.sh set <hub> verified <today>`.
4. Each hub not `replaced`, against the records linking it: a claim a newer record contradicts → corrected, linking that record, with its date. A long hub → cut agents' lines saying what happened, not what's true now.
5. Reply: what it fixed, asked about and left, each with its path.
