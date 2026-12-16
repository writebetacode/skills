# Shared scripts

The plugin's `bin/` folder holds the scripts more than one skill runs, so each shared answer has one source: a repo's main checkout, related repos, host, default branch and spec folders, where a skill keeps its records, whether Markdown lints clean, and where your knowledge vault is and how its notes are made, moved, found and checked.

## Why

Skills working out the same answer their own way drift apart, and outside this repo nothing linted the Markdown the skills wrote.

## What

Each script prints one answer for any skill that asks. `scripts/check.py` checks, before each commit here, that skills run them the right way.

## Behaviour

- `main-checkout.sh [path]` prints a folder's main checkout, where a repo's `CLAUDE.local.md` lives; a Claude Code worktree, still there or removed, maps to its repo, a submodule to its own checkout, and a bare repo's worktree to itself. A git folder fails.
- `record-dir.sh [--write] <area> [path]` prints the vault's folder for a skill's plans, research or a repo's reviews, made on `--write`; with no vault set, or one that can't be reached, it fails, pointing you to `/wbc:setup` or saying why.
- `related-repos.sh [path]` prints the main checkout's Related repos entries, tab-separated: name, absolute path, how they relate; an entry with no path gets the folder beside the main checkout named for it.
- `host.sh` prints `github` or `gitlab` from origin's host name alone, failing one way for an unrecognized host (the skill asks) and another for no `origin` remote (the skill treats the repo as local-only or says so).
- `default-branch.sh [path]` prints origin's default branch, read fresh; with no `origin` remote, the first local branch among `init.defaultBranch`, `main`, `master`, else the current one.
- `specs-dir.sh [path]` prints the repo's spec folders, most specs first, from tracked Markdown; none gives `docs/specs`. `plan` writes new specs to the first.
- `lint-md.sh <file>…` fixes what it can in those files and prints what's left as `<file>:<line> <rule>`. In the vault it skips notes and an idea's docs but lints a plan or research folder's working files.
- `vault-root.sh` prints the vault's folder, failing one way when none is set and another when it can't be reached; asked about a folder, it says whether Obsidian's command-line tool answers there and whether Bases is on.
- `repo-name.sh [path]` prints a repo's vault name: its hub's, else origin's repo name, else its folder's.
- `vault-note.sh` makes a note from its kind's template, moves, renames (fixing links), sets properties, adds under a heading, and files day notes by year and month. It refuses a taken name and never writes under `## My notes`.
- `vault-files.sh` says what each vault file is, so every script agrees on what counts as a note.
- `vault-find.sh [<name>…]` lists notes for those names, hubs first, with type, status and when last verified, narrowing by type, status or day.
- `vault-check.sh [note]` lists unresolved links and notes linking no hub; with no note, what a tidy looks for.
- Each vault script gives up on `obsidian` after 10 seconds and falls back to plain files.
- A failing script's words reach you through the skill.
- `check.py` fails, naming the file, on a shared script that's missing, not executable or unused; a skill running another skill's script, writing records without `lint-md.sh`, or naming `docs/specs`; a host-table flag missing from that CLI's help; a template or preset markdownlint rejects; and a kind the preset guide names without a template.

## Decisions

- **Shared scripts in `bin/`, presets outside any skill's folder**: Why: one source per answer, since copies drift, and `setup` and the vault scripts both read the presets.
- **Local-only repos told apart**: `host.sh` separates a missing `origin` from an unknown host, and `default-branch.sh` falls back locally only with no `origin`. Why: a local-only repo has no host to ask about, and falling back when `origin` is broken would hide it.
- **Spec folders found from tracked Markdown, most specs first**: Why: repos keep specs in many places, and the gitignored plan folder isn't the repo's.
- **Skills lint only what they write, by the right rules**: never your own files or vault notes, but a plan or research folder's working files; a repo's own setup for files it commits, the plugin's for the rest. Why: fixing yours would rewrite your lines, and plan files hold formats the skills read back. Not a plugin hook.
- **Obsidian only through these scripts, a hung call killed**: Why: its tool can delete notes and run code, and it can hang and ignore a plain kill.
- **`check.py` isolates CLI help calls and catches markdownlint failing to run**: Why: user config broke help calls in sandboxes, and a runner failure looked like a clean lint.

## Out of scope

- Keeping records in a repo's `.ai/` folder, the vault's layout (the knowledge vault spec), branch cleanup (the pr spec), and scripts one skill runs.

## Questions

- Over 600 words before. Cut it? → Cut, with related decisions grouped, but it still runs past 600: every decision that still holds stays, as agreed with the lean-skills request.
