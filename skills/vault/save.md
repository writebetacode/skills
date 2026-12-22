A save, for a skill or a session:

1. Today's day note: step 3's `touch` makes it. Text handed over gets no note, its facts going on hubs: then `<this skill's base directory>/../../bin/wbc vault new day <today>`.
2. A record not yet a note → `wbc vault new <kind> <name>`; taken → the note it names if that's the same thing, else another name. A folder record (a plan, a bug's research): its note `<name>.md` inside; name taken → `mv` the folder to a free one first.
3. Properties, through `set` and `push`: `repos`, `tickets`, `about`; moved or finished → `status`; replaced → also a line under them linking what replaced it. Then `wbc vault touch <note>`: today on `day`, `updated`, and a folder record's `## Files`.
4. Hubs: each thing it's about → `<this skill's base directory>/../../bin/wbc vault find <name>`; a `replaced` one → the hub its first line links; none → `wbc vault new <kind> <name>`, with an opening sentence, `repos` and `tickets`. Each fact that changes what a hub says → a `## Now` line, as SKILL.md shows (text: `- <claim>, [[<today>]]`), never an event (a PR opened or merged, a release: git and the host keep those); one it overturns → corrected in place.
   - A repo's hub: the path `<this skill's base directory>/../../bin/wbc vault repo <repo>` prints (exit 1 → do as it says). A feature's: looked up by key; its ticket's title or parent unknown → `ticket` skill, view.
   - An idea gets no hub; text about one → that line above its `## Files`.
5. `<this skill's base directory>/../../bin/wbc vault check <note>` for the record and each hub touched. `unresolved` → the note it meant; else, on a record this save made, the hub of what it names; on an older one, ask (`same-page`): needs a hub, or deleted? `no-hub` → at least its repo's hub.
6. Called from another skill's step: no reply of your own; that skill's next step follows in the same turn. Else reply in a line: the record's path, hubs touched, links still unresolved.
