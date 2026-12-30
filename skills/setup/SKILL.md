---
name: setup
description: Set up the wbc skills in the AI tool you're in: your CLIs, each repo's related repos and debug tools, your knowledge vault with a note per tool, and daily's sources. Rerun to add repos or check the vault.
disable-model-invocation: true
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

`wbc`, here and in this skill's other files: `${CLAUDE_PLUGIN_ROOT}/bin/wbc`.

After a compaction, read again each file your current step names before going on: only this file comes back by itself.

`wbc` exits 1 → its words; `setup layout`, `lines` and `status-line` only show their change, and make it with `--write`. Ask via `same-page`. Never install or log in yourself: give them the command to run with `!`. Write nothing before the user confirms step 9's changes, shown in full outside `same-page`.

First, `wbc setup cli`: the AI tool you're in, the only one you set up; exit 1 → its words; stop. The instructions, below: its `instructions:` file. The lines it prints to add, from another tool's (`other:`), go among step 9's changes word for word; what it says is settled: never ask about it.

A repo's files go in its main checkout: `wbc repo main <path>`, failing → skip that path, saying why.

1. Repos: this one, paths the user names, or each repo up to two levels under a folder they name (`find <folder> -maxdepth 3 -name .git -type d`); rerun → also those `wbc repo related <repo>` prints.
2. Tools: `git --version` (2.38+), `npx --version`, `wbc --version` (Node 22.18+; exit 3 → its words), and each repo's host logged in: `wbc repo logins <repo>… [--jira]`, `--jira` if they use Jira (ask).
3. `## Related repos`, that heading exactly (`wbc` reads it), only from evidence in the code, never names. Each link → a line in both repos: the other's name (`origin`'s owner/repo, else folder), its path from this main checkout, how they relate, in a few words:
   - ✓ `- acme/web (../web): imports @acme/cart; calls /api/cart/*`
4. `## Debug tools`, for repos with none in `CLAUDE.md` or `CLAUDE.local.md`: propose lines, among step 9's changes, from what the repo shows and connected tools, databases read-only, for the user to confirm or fill in. Secrets by name, never value.
5. Vault: `wbc vault root`; it prints one → Rerun below; one is set but can't be reached → say so, in its words, and skip this step; none set → ask where the skills should keep their records (a new or empty folder outside every repo, not notes they keep), and whether they use Obsidian and want its command-line tool, which keeps links right. Obsidian → [obsidian.md](obsidian.md). The changes: `wbc setup layout <vault>` (`--obsidian` for Obsidian), Hubs, and this for the instructions, bracketed `(Obsidian, with its command-line tool)` only when they want the tool and `--app` printed `tool: yes`, else `(Obsidian)` or `(plain Markdown)`:

   ```md
   ## Vault
   - Knowledge: ~/vault (Obsidian, with its command-line tool)
   - Look in the vault first, save what's worth keeping through `wbc:vault`, and never touch a note's `## My notes`.
   - Asked for a plan: always the `wbc:plan` skill, never plan mode or a plan file, even when another note says to write one.
   ```

6. With a vault set or agreed: tool hubs, [tools.md](tools.md), and Entry below.
7. `## Daily` in the instructions: among step 9's changes, each host logged in at step 2, named as its line starts (`GitHub`, `GitLab: <host>`, `Jira`) and each connected chat, docs or ticket tool (`Slack: <tool>, <channels or DMs>`); add only lines it lacks.
8. Settings below.
9. Show every change, file by file, each line it adds as written. Confirmed → write in this order, stopping at a failed write:
   1. `git -C <repo> check-ignore -q CLAUDE.local.md` fails anywhere → ask once, then add `CLAUDE.local.md` to `git config --global --includes --path core.excludesFile`; unset → give them a `!` command adding it to `${XDG_CONFIG_HOME:-$HOME/.config}/git/ignore`.
   2. Each main checkout's `CLAUDE.local.md`, a section at a time: `wbc setup lines <file> '<heading>' --write`, its lines in a quoted heredoc. A repo listed by name there or in `CLAUDE.md` gets no line; a listed path that no longer resolves → the same-named repo's path from this run, by Edit (none, or stale in `CLAUDE.md` → tell them). Then `wbc lint <file>` until clean.
   3. The vault's layout and hubs.
   4. The instructions, the same way; refused → its sections to paste.
   5. Settings, then tool hubs and the entry.

   A write refused → say so, and for a refused Edit the line to fix; stop.
10. Reply: each check and fix, what was written where, what wasn't and why, what's left for them.

## Rerun

- `## Vault` without its plan line above → `wbc setup lines <instructions> Vault`, that line in a quoted heredoc, among step 9's changes.
- `wbc setup layout <vault>`, never `--obsidian`. `guide`: the plugin's text in the vault's guide gets brought up to date; each `rule`: a line of theirs in it, moving under its `## Your rules`, where agents follow it. Show those as moves, never as new lines.
- Hubs.
- `Knowledge:` says Obsidian, or layout printed `daily-format` → [obsidian.md](obsidian.md).

## Hubs

Per repo: `wbc vault repo <repo> <vault>/repos`, which finds or makes its hub, `origin` set. Exit 1 → do as it says.

## Entry

A `topic` hub for the AI tool you're in, which `plan` picks tools by: 2–5 lines, each a kind of work and how you know: a tool you have that others may lack, your models now, or something tried before this run. No model's version.

- ✓ `- Good at making images: it has a tool for it`

Shown at step 9; then the `vault` skill, save, and `wbc vault set <hub> cli <command>`, the one `cli:` gives. `entry:` names one → only a line that no longer holds, or a kind of work gained, is among the changes; none → don't mention it.

## Settings

To show at step 9:

1. `wbc setup settings`, plus `--vault <vault>` with one set or agreed: a diff that lets the skills write in the vault and, in Claude Code, turns off fork mode, so they wait for their helpers. A fork mode already set stays. Ask about neither.
2. It prints `no status line is set` → ask, before showing step 9's changes, whether they want the plugin's: the folder (and worktree, in one), model and effort, context used, the 5-hour limit and its reset, today's estimated spend. Yes → step 1 again with `--status-line`, its `new file:` among the changes.
3. It prints `merges and releases aren't allowed yet` → then ask whether merging a PR, pruning its branch, and shipping a release, its push and PR included, may go ahead without the AI tool stopping them: the skills still wait for their go, but it won't ask a second time. Yes → step 1 again with `--merges`.

Once step 9's changes are confirmed: `wbc setup status-line --write` if they wanted it; then step 1's command once more, with every option they said yes to, since the file may have changed meanwhile, and the `cp` it prints; refused → the diff's added lines, to add by hand. Fork mode turned off → say in the reply: from the next session on.
