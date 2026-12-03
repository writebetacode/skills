The vault step (SKILL.md step 5). A knowledge vault is one folder of Markdown notes outside every repo, built for Obsidian, where the skills keep their records and look first.

First `<this skill's base directory>/../../bin/vault-root.sh`: exit 0 (a vault is set) → [rerun.md](rerun.md) instead of the steps below; exit 2 → say so, in its words, and skip this step; exit 1 → the steps below. A vault set or made here → drop `## Daily`'s `Notes:` line, shown at SKILL.md step 7: `daily` writes into the vault's day notes.

1. Whether they want one. No → skip this step: the skills keep their files in each repo's `.ai/`. Yes → where: a new or empty folder outside every repo. A folder of notes they already use → [port.md](port.md), and ask where the new one goes. Then whether they use Obsidian, and if so, whether the skills should use its command-line tool, which keeps links in step when a note moves.
2. Obsidian → [obsidian.md](obsidian.md). Else say the lists in a day's note and each hub show only in Obsidian.
3. Shown at SKILL.md step 7, written per [write.md](write.md):
   - `<this skill's base directory>/vault-layout.sh <vault>`, `--obsidian` for Obsidian: each `add` is a folder or preset file `--write` makes, never over a file that's there.
   - A hub per repo in this run, per [hubs.md](hubs.md).
   - `## Vault` for `~/.claude/CLAUDE.md`. The brackets tell the scripts whether to use the tool: `(Obsidian, with its command-line tool)` only when they want the tool and `--app` printed `tool: yes`, else `(Obsidian)` or `(plain Markdown)`:

     ```md
     ## Vault
     - Knowledge: ~/vault (Obsidian, with its command-line tool)
     - Look in the vault first, save what's worth keeping through `wbc:vault`, and never touch a note's `## My notes`.
     ```

   - Access, per [access.md](access.md).
