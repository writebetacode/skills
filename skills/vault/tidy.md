A tidy:

1. `<this skill's base directory>/../../bin/vault-check.sh`, with no note.
2. Whose text it is: in a note made from a template (it has `## My notes`), the lines above that heading are the agents', so fix those. A line there the user wrote, and any note without `## My notes`, is the user's: ask before each change, via `same-page`, one at a time. Under `## My notes` → said, left: agents never write there.
3. Per finding:
   - `unresolved <note> <link>` → the note it clearly meant; none → ask, via `same-page`, once for each such link however many notes hold it, whether what it names needs a hub or was deleted, like an idea you dropped. A hub → made per [hubs.md](hubs.md). Deleted → in each line or property agents wrote, the link becomes its plain name, so the note still says what it was about and later tidies don't ask again; in one the user wrote, ask first, as in step 2.
   - `orphan <note>` → an idea → said, left: never a hub pushed onto it. Else the hub of what it's about, found or made per hubs.md, pushed to its `about` (a repo's hub: `repos`); not clear what it's about → said, left.
   - `duplicate <a> <b>` → ask which stays. The other's `## Now` lines join the one that stays; the other gains `status: replaced`, which later checks skip, and a first line linking the one that stays. Never deleted.
   - `tag <a> <b>` → the spelling more notes use, in each note that has the other.
   - `stale <hub> <date>` → each claim checked as in [lookup.md](lookup.md) steps 2 and 3; one that can't be checked here → said, left.
4. Each hub not `replaced`, against the records that link to it: a claim a newer record contradicts → corrected in place, linking that record, with its date; a line the user wrote stays, and the correction goes below it. A hub grown long → cut the agents' lines that say what happened rather than what's true now: that history is already in its records.
5. Reply: what it fixed, what it asked about, and what it left, each with its note's path.
