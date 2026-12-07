A save, for a skill or a session:

1. What's handed over: a record a skill wrote (its path), or something worth keeping (its text), which gets no note of its own: its facts go on hubs, step 4. Either way, today's day note first: none → `<this skill's base directory>/../../bin/vault-note.sh new day <today>`.
2. Place a record. Not yet a note → `vault-note.sh new <kind> <name>`; exit 3 → it printed the note holding that name: the same thing → that note, else another name. A folder record (a plan, a bug's research) → its note `<name>.md` in the folder: a sentence or two on what it is, then relative Markdown links to its files under `## Files`, which keep their names. A folder record's name taken → `mv` the folder to a free name first, since its note shares the folder's name.
3. Its properties, through `vault-note.sh set` and `push`: `repos` (`"[[<name>]]"`, from `<this skill's base directory>/../../bin/repo-name.sh` in each repo), `tickets`, `about`, today on `day`, `updated`. Moved or finished → its `status` too, as the guide names them.
4. Hubs, per [hubs.md](hubs.md).
5. A record whose work is done isn't changed again, beyond step 3's `status`, `day` and `updated`, and, once replaced, a line under its properties linking what replaced it.
6. `<this skill's base directory>/../../bin/vault-check.sh <note>`, for the record and each hub this save touched: fix each unresolved link (the note it meant; a thing it names that the record is about → that thing's hub, when this save made the record; on an existing record, ask first, as in [tidy.md](tidy.md), since it may name an idea you deleted); `no-hub` → its repo's hub at least.
7. Reply to the caller in a line: the record's path, if any, the hubs touched, and any link still unresolved.
