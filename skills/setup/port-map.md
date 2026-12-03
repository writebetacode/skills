Where each of an old vault's notes goes in the new one ([port.md](port.md) step 1). Their words go under `## My notes`, which agents never touch:

- A day note → `daily/<YYYY>/<MM>/` for the date its name starts with (`daily/past-years/<YYYY>/<MM>/` once that year is over; no date in front: `daily/`), byte for byte, its name kept.
- A note about one repo, feature, topic, tool (a `topic`) or person → that hub, [hubs.md](hubs.md)'s for a repo in this run, else `<this skill's base directory>/../../bin/vault-note.sh new <kind> <name> <new vault>/<its folder>`. Its name is kept unless the guide names that kind otherwise (a feature: its ticket's key and title); a new name → `push` the old one onto its `aliases`, so it's still found by it. Their properties go onto the hub (`vault-note.sh push` for a list's items, else `set`), never `type` or `status`.
- Each item of a to-do list → `vault-note.sh new todo <the item> <new vault>/todos`, the item and its sub-items under `## My notes`; ticked → `set <it> status done`. `push` onto its `about` the hub its list's note is about, or one the item names.
- A folder their own skills write to, attachments, and `.obsidian/` → copied as they are, at the same paths, never over a file that's there. One named as a layout folder (`plans/`, `research/`…) → ask for another path: the skills read and write there. `.obsidian/` coming over → `vault-layout.sh` without `--obsidian`; tell them to check the settings [obsidian.md](obsidian.md)'s last line names.

Their text is copied by Bash, never retyped, so it stays word for word, in few commands: each may ask until access is written. A hub and a to-do end at `## My notes`, so append:

```sh
{ echo; awk 'NR==1 && $0=="---" {fm=1; next} fm && $0=="---" {fm=0; next} !fm' "<old note>"; } >> "<hub>"
{ echo; sed -n '<first>,<last>p' "<old list>"; } >> "<to-do>"
```
