For a vault they use in Obsidian ([vault.md](vault.md)). Check with `<this skill's base directory>/../../bin/vault-root.sh --app <vault>`, never `obsidian` itself, which can also delete notes and run code. It prints `tool:` and `bases:`.

- The command-line tool → first they turn it on (Obsidian 1.12 or later: Settings, General, "Command line interface") and open the folder as a vault in Obsidian. `tool: no` → say what failed (`obsidian` isn't on the path, or the folder isn't open in Obsidian) and offer to check again or go on without the tool.
- `bases: off` or `unknown` → tell them to turn on Settings, Core plugins, Bases: a day's note and each hub list their notes through it.
- `vault-layout.sh --obsidian` printing `keep .obsidian/` → tell them to check that Obsidian's Daily notes use the folder `daily` and the template `templates/day`, Templates the folder `templates`, and Files and links has "Automatically update internal links" on, so Obsidian's own buttons match the layout.
