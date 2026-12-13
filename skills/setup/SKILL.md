---
name: setup
description: Set up the wbc skills on this machine: check git, gh, glab, acli, jq and npx, link related repos and list debug tools in each repo's CLAUDE.local.md, build your knowledge vault with a note per tool you use, and choose daily's sources. Run it again to add repos or check the vault.
disable-model-invocation: true
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

Walk the user through each step. Ask via `same-page`; step 8's changes are shown in full outside it. Write nothing before step 8's confirm.

Each repo's files live in its main checkout: `${CLAUDE_PLUGIN_ROOT}/bin/main-checkout.sh <path>` (fails → skip that path, saying why).

`~/.claude/` means `$CLAUDE_CONFIG_DIR` when that's set: Claude Code and the plugin's scripts read `CLAUDE.md` and `settings.json` there.

1. Repos: the repo you're in, if any, plus the paths the user names, or each git repo up to two levels under a folder they name (`find <folder> -maxdepth 3 -name .git -type d`: skips worktrees and submodules). Re-run → also each repo already under `## Related repos` in those repos' `CLAUDE.md` or `CLAUDE.local.md`.
2. Tools: in each repo, `${CLAUDE_PLUGIN_ROOT}/bin/host.sh` (exit 2, no `origin` remote → skip host check for this repo; exit 1 → ask) and the host from `git remote get-url origin` (an SSH alias → `ssh -G <alias> | awk '/^hostname /{print $2}'`); ask whether they use Jira. Per host, installed (`command -v`) and logged in; `git --version` 2.38 or later. Never install or log in yourself; tell them to run the login with `!`.

   | Tool | Logged in | Login | Install |
   | --- | --- | --- | --- |
   | `git` | | | <https://git-scm.com/downloads> |
   | `gh` | `gh auth status --hostname <host>` | `gh auth login --hostname <host> --web` | <https://cli.github.com> |
   | `glab` | `glab auth status --hostname <host>` | `glab auth login --hostname <host> --web` | <https://gitlab.com/gitlab-org/cli> |
   | `acli` | `acli jira auth status` | `acli jira auth login --web` | <https://developer.atlassian.com/cloud/acli/> |
   | `jq` | | | <https://jqlang.org/download/> |
   | `npx` | | | <https://nodejs.org/en/download> |

3. Links, from evidence in the code only, never names alone (a wrong link sends `plan`, `research` and `review` into repos that don't matter): package dependencies between them; one calling another's API (routes it serves vs clients and base URLs); shared schemas or message topics; compose services; submodules. Each link → a line in both repos: the other repo's name (its `origin`'s owner/repo, else its folder's name), its path relative to the main checkout whose file it's in, how they relate in ≤12 words:
   - ✓ `- acme/web (../web): imports @acme/cart; calls /api/cart/*`
4. Debug tools, only for repos with no `## Debug tools` in `CLAUDE.md` or `CLAUDE.local.md`: propose lines from what the repo shows (cluster manifests → logs, error-tracker config, compose → logs, a read-only database by its variable or secret name, never a value, since every session loads this file as plain text) and the connected tools in this session; the user confirms or fills them in.
   - ✓ ``- Logs: `kubectl logs -n shop deploy/api --since=24h` ``
5. Vault: whether they want a knowledge vault, and where, per [vault.md](vault.md), which sends you to [rerun.md](rerun.md) when a vault is set, [port.md](port.md) and [port-map.md](port-map.md) to port one they use, [obsidian.md](obsidian.md) for Obsidian, [hubs.md](hubs.md) for each repo's hub and [access.md](access.md) for Claude Code's access. A vault set and reachable, or made here → each repo's `.ai/` plans, research and reviews move into it, per [move.md](move.md). Asked to turn it off → move.md's Out instead. move.md reads a review's PR state from review's [../review/github.md](../review/github.md) or [../review/gitlab.md](../review/gitlab.md).
6. Tool hubs, only with a vault in use (set and reachable, or agreed at step 5): per [tools.md](tools.md).
7. Daily's sources, for `## Daily` in `~/.claude/CLAUDE.md`: offer each host logged in at step 2 (`GitHub`, `GitLab: <host>`, `Jira`) and each connected tool in this session that reads chat, docs or tickets (`Slack: <tool>, <channels or DMs>`); ask for a notes file (`Notes: <path, {date} for the day>, under <heading>`), offering the current `Notes:` line, only when step 5 left no vault set (with one, [vault.md](vault.md) drops that line). One `Notes:` line only: a different answer replaces it. A `## Daily` there → add only source lines it lacks.
8. Show every change, per repo, for the vault, and for `~/.claude/CLAUDE.md` and `~/.claude/settings.json`, then ask to confirm; write only once they do, per [write.md](write.md).
9. Reply: the tool checklist, with each fix; each tool hub's way in and check, with any fix; per file (each repo's, `~/.claude/CLAUDE.md`, `~/.claude/settings.json`), the lines added; the vault's folders, files and hubs added, each kind of note added and each one a folder of theirs holds back, the records moved in or out, and where its guide differs from the layout; anything not written, and why; what's left for the user.
