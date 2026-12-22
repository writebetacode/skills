Check with `wbc vault root --app <vault>` (`wbc` as SKILL.md has it), never `obsidian` itself, which can delete notes.

- The command-line tool → they turn it on (Obsidian 1.12+: Settings, General, "Command line interface") and open the folder as a vault; `tool: no` → say why, and offer to check again or go on without it.
- `bases: off` or `unknown` → tell them to turn on Settings, Core plugins, Bases: day notes and hubs list notes through it.
- `wbc setup layout` prints `keep .obsidian/` → tell them to check Daily notes (folder `daily`, date format `YYYY/MM/YYYY-MM-DD`, template `templates/day`), Templates (folder `templates`) and Files and links ("Automatically update internal links" on).

Rerun:

- `wbc setup layout` prints `daily-format`, which it never fixes → tell them to set Obsidian's Daily notes date format to `YYYY/MM/YYYY-MM-DD`, else its button makes a second day note.
- `Knowledge:` names the command-line tool → `wbc vault root --cli` exits 0 and `wbc vault root --app <vault>` prints `tool: yes`; else say which failed, and offer to turn it on again or drop it from the brackets.
