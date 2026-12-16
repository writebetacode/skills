The vault step (SKILL.md step 5). A knowledge vault is one folder of Markdown notes outside every repo, built for Obsidian, where the skills keep their records and look first.

First `<this skill's base directory>/../../bin/vault-root.sh`: exit 0 (a vault is set) → Rerun below instead of the steps; exit 2 → say so, in its words, and skip this step; exit 1 → the steps. A vault set or made here → drop `## Daily`'s `Notes:` line, shown at SKILL.md step 8: `daily` writes into the vault's day notes.

1. Whether they want one. No → skip this step: the skills keep their files in each repo's `.ai/`. Yes → where: a new or empty folder outside every repo (a folder of notes they already use isn't one: ask for another). Then whether they use Obsidian, and if so, whether the skills should use its command-line tool, which keeps links in step when a note moves.
2. Obsidian → Obsidian below. Else say the lists in a day's note and each hub show only in Obsidian.
3. Shown at SKILL.md step 8, written per [write.md](write.md):
   - `<this skill's base directory>/vault-layout.sh <vault>`, `--obsidian` for Obsidian: each `add` is a folder or preset file `--write` makes, never over a file that's there.
   - A hub per repo in this run, per Hubs below.
   - `## Vault` for `~/.claude/CLAUDE.md`. The brackets tell the scripts whether to use the tool: `(Obsidian, with its command-line tool)` only when they want the tool and `--app` printed `tool: yes`, else `(Obsidian)` or `(plain Markdown)`:

     ```md
     ## Vault
     - Knowledge: ~/vault (Obsidian, with its command-line tool)
     - Look in the vault first, save what's worth keeping through `wbc:vault`, and never touch a note's `## My notes`.
     ```

   - Access, per Access below.

## Rerun

A vault is set, at the folder `vault-root.sh` printed. Ask nothing about where. Check each of these, shown at SKILL.md step 8 and written per write.md:

- `<this skill's base directory>/vault-layout.sh <vault>`, written with `--write` and never `--obsidian`, which would add Obsidian settings a rerun doesn't show:
  - `add`: a layout folder, or a preset where the guide, a base or a kind's template is missing. A file that's there is never overwritten, even when it differs from the preset.
  - `guide <kind> <its folder> <the layout's>`: a place the guide's table of kinds and folders differs from the layout. Said, and nothing moves: the scripts keep the layout whatever the guide says.
  - `row <kind>`: a kind of note the plugin gained since the vault was built. Shown as its template and its row in the guide, both added with the rest; no other line of the guide changes.
  - `taken <folder>/`: such a kind, held back because a folder of theirs, holding files and none of that kind's notes, sits where it would live. Said, and nothing is added for it: their folder stays as it is. Tell them to rename theirs, in Obsidian so its links follow, then rerun to add the kind.
  - `no-template <kind>`: a kind the guide names that no note can be made from until they add its template.
  - `daily-format`: tell them to set Obsidian's Settings, Daily notes, Date format to `YYYY/MM/YYYY-MM-DD`, or its button makes a second day note beside the one `daily` files in `daily/<YYYY>/<MM>/`.
  - A folder it doesn't name is theirs: never moved, changed or called a problem.
- A hub per repo in this run, per Hubs: one that's missing is made.
- The `Knowledge:` line says the command-line tool → `vault-root.sh --cli` exits 0 and `vault-root.sh --app <vault>` prints `tool: yes`. Else say which failed, and offer to turn the tool on again (Obsidian below) or drop it from the brackets.
- Access: no difference → it holds.

## Obsidian

Check with `<this skill's base directory>/../../bin/vault-root.sh --app <vault>`, never `obsidian` itself, which can also delete notes and run code. It prints `tool:` and `bases:`.

- The command-line tool → first they turn it on (Obsidian 1.12 or later: Settings, General, "Command line interface") and open the folder as a vault in Obsidian. `tool: no` → say what failed (`obsidian` isn't on the path, or the folder isn't open in Obsidian) and offer to check again or go on without the tool.
- `bases: off` or `unknown` → tell them to turn on Settings, Core plugins, Bases: a day's note and each hub list their notes through it.
- `vault-layout.sh --obsidian` printing `keep .obsidian/` → tell them to check that Obsidian's Daily notes use the folder `daily`, the date format `YYYY/MM/YYYY-MM-DD` and the template `templates/day`, Templates the folder `templates`, and Files and links has "Automatically update internal links" on, so Obsidian's own buttons match the layout.

## Hubs

A hub per repo in this run: named by `<this skill's base directory>/../../bin/repo-name.sh <repo>`, made with `<this skill's base directory>/../../bin/vault-note.sh new repo <name> <vault>/repos`, then `vault-note.sh set <its path> origin <origin's URL>` when `git -C <repo> remote get-url origin` succeeds. Exit 3 → it's there, unless that note's `origin` is another repo's: ask what to call this one.

## Access

So a write in the vault doesn't prompt each time:

- Shown at SKILL.md step 8: `<this skill's base directory>/vault-access.sh <vault> > <temp file>`, which prints `~/.claude/settings.json` as it would become, then `diff -u ~/.claude/settings.json <temp file>` (no such file → the temp file).
- Written at write.md step 5: the temp file over `~/.claude/settings.json`. Refused (Claude Code protects it) → the diff's added lines, for them to add by hand.
