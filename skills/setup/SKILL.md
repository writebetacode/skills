---
name: setup
description: Set up the wbc skills: your CLIs, each repo's related repos and debug tools, your knowledge vault with a note per tool, and daily's sources. Rerun to add repos or check the vault.
disable-model-invocation: true
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

After a compaction, read again each file your current step names before going on: only this file comes back by itself.

Every `wbc` here: `${CLAUDE_PLUGIN_ROOT}/bin/wbc`, exit 1 → its words. Ask via `same-page`. Never install or log in yourself: give them the command to run with `!`. Write nothing before the user confirms step 9's changes, shown in full outside `same-page`.

A repo's files go in its main checkout: `wbc repo main <path>`, failing → skip that path, saying why. `~/.claude/`: `$CLAUDE_CONFIG_DIR` if set.

1. Repos: this one, paths the user names, or each repo up to two levels under a folder they name (`find <folder> -maxdepth 3 -name .git -type d`); rerun → also those `wbc repo related <repo>` prints.
2. Tools: git 2.38+, npx, Node 22.18+ (`wbc --version`; exit 3 → its words, how to update included), and each repo's host logged in: `wbc repo logins <repo>… [--jira]`, `--jira` if they use Jira (ask): a line per host, each not ready with the command that fixes it, and any other place they're logged in.
3. `## Related repos`, that heading exactly (`wbc` reads it), only from evidence in the code, never names. Each link → a line in both repos: the other's name (`origin`'s owner/repo, else folder), its path from this main checkout, how they relate in ≤12 words:
   - ✓ `- acme/web (../web): imports @acme/cart; calls /api/cart/*`
4. `## Debug tools`, for repos with none in `CLAUDE.md` or `CLAUDE.local.md`: propose lines from what the repo shows and connected tools, databases read-only, for the user to confirm or fill in. Secrets by name, never value.
5. Vault: `wbc vault root`; it prints one → Rerun below; one is set but can't be reached → say so, in its words, and skip this step; none set → ask where the skills should keep their records (a new or empty folder outside every repo, not notes they keep), and whether they use Obsidian and want its command-line tool, which keeps links right. Obsidian → Obsidian below. The changes: `wbc setup layout <vault>` (`--obsidian` for Obsidian; `--write` to write), Hubs, and this for `~/.claude/CLAUDE.md`, bracketed `(Obsidian, with its command-line tool)` only when they want the tool and `--app` printed `tool: yes`, else `(Obsidian)` or `(plain Markdown)`:

   ```md
   ## Vault
   - Knowledge: ~/vault (Obsidian, with its command-line tool)
   - Look in the vault first, save what's worth keeping through `wbc:vault`, and never touch a note's `## My notes`.
   - Asked for a plan: always the `wbc:plan` skill, never plan mode or a plan file, even when another note says to write one.
   ```

6. Tool hubs, with a vault set or agreed: [tools.md](tools.md).
7. `## Daily` in `~/.claude/CLAUDE.md`: offer, among step 9's changes and never as a question of its own, each host logged in at step 2, named as its line starts (`GitHub`, `GitLab: <host>`, `Jira`) and each connected chat, docs or ticket tool (`Slack: <tool>, <channels or DMs>`); add only lines it lacks.
8. Claude Code settings: Settings below.
9. Show every change, file by file, each line it adds as written. Confirmed → write in this order, stopping at a failed write:
   1. `git -C <repo> check-ignore -q CLAUDE.local.md` fails anywhere → ask once, then add `CLAUDE.local.md` to `git config --global --includes --path core.excludesFile`; unset → give them a `!` command adding it to `${XDG_CONFIG_HOME:-$HOME/.config}/git/ignore`.
   2. Each main checkout's `CLAUDE.local.md`, a section at a time: `wbc setup lines <file> '<heading>'`, its lines in a quoted heredoc. A repo listed by name there or in `CLAUDE.md` gets no line; a listed path that no longer resolves → the same-named repo's path from this run, by Edit (none, or stale in `CLAUDE.md` → tell them). Then `wbc lint <file>` until clean.
   3. The vault's layout and hubs.
   4. `~/.claude/CLAUDE.md`; refused → its sections to paste.
   5. Settings, then tool hubs.

   A write refused → say so, and for a refused Edit the line to fix; stop.
10. Reply: each check and fix, what was written where, what wasn't and why, what's left for them.

## Rerun

- `## Vault` without its plan line above → `wbc setup lines ~/.claude/CLAUDE.md Vault`, that line in a quoted heredoc, among step 9's changes.
- `wbc setup layout <vault>`, never `--obsidian`. `daily-format` → tell them to set Obsidian's Daily notes date format to `YYYY/MM/YYYY-MM-DD`, else its button makes a second day note.
- Hubs.
- The command-line tool, when `Knowledge:` names it: `wbc vault root --cli` exits 0 and `wbc vault root --app <vault>` prints `tool: yes`; else say which failed, and offer to turn it on again or drop it from the brackets.

## Obsidian

Check with `wbc vault root --app <vault>`, never `obsidian` itself, which can delete notes.

- The command-line tool → they turn it on (Obsidian 1.12+: Settings, General, "Command line interface") and open the folder as a vault; `tool: no` → say why, and offer to check again or go on without it.
- `bases: off` or `unknown` → tell them to turn on Settings, Core plugins, Bases: day notes and hubs list notes through it.
- `keep .obsidian/` → tell them to check Daily notes (folder `daily`, date format `YYYY/MM/YYYY-MM-DD`, template `templates/day`), Templates (folder `templates`) and Files and links ("Automatically update internal links" on).

## Hubs

Per repo: `wbc vault repo <repo> <vault>/repos`, which finds or makes its hub, `origin` set. Exit 1 → do as it says.

## Settings

To show at step 9:

1. `wbc setup settings`, plus `--vault <vault>` with one set or agreed: a diff that lets the skills write in the vault and turns off fork mode, so they wait for their helpers. A fork mode they'd already set stays: theirs, not a fault. Ask about neither.
2. It prints `no status line is set` → ask, before showing step 9's changes, whether they want the plugin's: the folder (and worktree, in one), model and effort, context used, the 5-hour limit and its reset, today's estimated spend. Yes → step 1 again with `--status-line`, its `new file:` among the changes.
3. It prints `merges and releases aren't allowed yet` → then ask whether merging a PR, pruning its branch, and tagging and publishing a release may go ahead without Claude Code stopping them: the skills still wait for their go, but Claude Code won't ask a second time. Never add it unasked: that stop is a safeguard. Yes → step 1 again with `--merges`.

To write, only once step 9's changes are confirmed: `wbc setup status-line --write` if they wanted it; then step 1's command once more, with every option they said yes to, since the file may have changed meanwhile, and the `cp` it prints; refused → the diff's added lines, to add by hand. Fork mode turned off → say in the reply that it takes effect from the next session on.
