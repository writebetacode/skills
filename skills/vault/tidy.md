A tidy, each hub line changed through SKILL.md's save:

1. `<this skill's base directory>/../../bin/wbc vault check`, with no note.
2. Agents' lines → fixed; before each change to the user's (any note without `## My notes` is all theirs), ask (`same-page`); under `## My notes` → said, left.
3. Per finding:
   - `unresolved <note> <link>` → the note it clearly meant; else ask once per link, however many notes hold it: needs a hub (a save's `## <name> (<kind>): <what it is>` alone makes it), or deleted? Deleted → the link becomes its plain name.
   - `orphan <note>` → push the hub of what it's about, found or made, to its `about` (a repo's: `repos`); an idea, or unclear → said, left.
   - `duplicate <a> <b>` → ask which stays, then `<this skill's base directory>/../../bin/wbc vault join <it> <the other>`: every line the other had is on it or in its history, and the other points there.
   - `tag <a> <b>` → the spelling more notes use, everywhere.
   - `stale <hub> <date>` → each claim about code, in its repo's checkout (the session's, or the path `<this skill's base directory>/../../bin/wbc repo related --origin <its hub's origin>` prints): `git fetch -q origin`, then `git log --first-parent --since="<verified> 00:00" --oneline origin/<default> -- <its files>` (`<default>`: `<this skill's base directory>/../../bin/wbc repo default-branch <checkout>`; no `origin` → local `<default>`, no fetch). Nothing → it holds; else read the code: wrong → corrected (`~`); uncheckable → said, left. All code claims hold → `<this skill's base directory>/../../bin/wbc vault set <hub> verified <today>`.
4. Each hub not `replaced`, against the records linking it: a claim a newer record contradicts → corrected (`~`), ending `, [[<that record>]], <its date>`.
5. Each `long <hub> …`, last, since steps 3 and 4 may shorten it: `<this skill's base directory>/../../bin/wbc vault check <hub>` lists what looks ready to leave; read the hub, then do as it says.
6. A secret met in a note → where it is, for the user to take out, never its value.
7. Reply: what it fixed, asked about and left, each with its path.
