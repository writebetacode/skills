A rerun of the vault step: a vault is set, at the folder `vault-root.sh` printed ([vault.md](vault.md)). Ask nothing about where. Check each of these, shown at SKILL.md step 8 and written per [write.md](write.md):

- `<this skill's base directory>/vault-layout.sh <vault>`, written with `--write` and never `--obsidian`, which would add Obsidian settings a rerun doesn't show:
  - `add`: a layout folder, or a preset where the guide, a base or a kind's template is missing. A file that's there is never overwritten, even when it differs from the preset.
  - `guide <kind> <its folder> <the layout's>`: a place the guide's table of kinds and folders differs from the layout. Said, and nothing moves: the scripts keep the layout whatever the guide says.
  - `row <kind>`: a kind of note the plugin gained since the vault was built. Shown as its template and its row in the guide, both added with the rest; no other line of the guide changes.
  - `taken <folder>/`: such a kind, held back because a folder of theirs, holding files and none of that kind's notes, sits where it would live. Said, and nothing is added for it: their folder stays as it is. Tell them to rename theirs, in Obsidian so its links follow, then rerun to add the kind.
  - `no-template <kind>`: a kind the guide names that no note can be made from until they add its template.
  - `daily-format`: tell them to set Obsidian's Settings, Daily notes, Date format to `YYYY/MM/YYYY-MM-DD`, or its button makes a second day note beside the one `daily` files in `daily/<YYYY>/<MM>/`.
  - A folder it doesn't name is theirs: never moved, changed or called a problem.
- A hub per repo in this run, per [hubs.md](hubs.md): one that's missing is made.
- The `Knowledge:` line says the command-line tool → `vault-root.sh --cli` exits 0 and `vault-root.sh --app <vault>` prints `tool: yes`. Else say which failed, and offer to turn the tool on again ([obsidian.md](obsidian.md)) or drop it from the brackets.
- Access, per [access.md](access.md): no difference → it holds.
