# Shared scripts

The plugin's `bin/` folder holds the scripts more than one skill runs, so each shared answer has one source: a repo's related repos, host, default branch and spec folders, whether Markdown lints clean, and where your knowledge vault is, whether Obsidian answers for it, and how a note in it is made, moved, found and checked. It's for the skills that run them and whoever maintains the skills.

## Why

Skills working out the same answer their own way drift apart: one finds a repo's specs, another starts a second folder beside them. And outside this repo, whose lint hook runs only here, nothing linted the Markdown the skills wrote.

## What

Each script prints one answer for any skill that asks. Before each commit here, `scripts/check.py` checks that skills run them the right way.

## Behaviour

- `related-repos.sh [path]` prints the Related repos entries in the main checkout's `CLAUDE.md` and `CLAUDE.local.md`, tab-separated: name, absolute path, how they relate. Outside a repo, it reads the folder's own files.
- An entry with no path gets the folder named for the repo beside the main checkout; paths that don't exist still print.
- `host.sh` prints `github` or `gitlab` for origin, judged by origin's host name alone, since a repo's path can name the other host (`gitlab.com/acme/github-sync`). It fails one way when `origin` exists on an unrecognized host (so the skill asks you, or `daily` marks it not checked), and another when the repo has no `origin` remote at all (so `daily` and `setup` skip it, `build` treats it as local-only, and remote-only skills say there is no `origin` remote instead of asking which host).
- `default-branch.sh [path]` prints origin's default branch, read fresh from origin. In a local-only repo with no `origin` remote, it falls back to the first local branch that exists among git's configured `init.defaultBranch`, `main`, `master`, or otherwise the current branch (covering custom names and repos with no commits yet). When `origin` exists but has no default branch, it still fails.
- `specs-dir.sh [path]` prints the repo's spec folders relative to its root, most specs first: each outermost folder named `specs` holding tracked Markdown, like `docs/superpowers/specs` or `openspec/specs`. With none, it prints `docs/specs`; outside a repo, it fails.
- `plan` puts a new spec in the first folder printed; `plan` and `review` find specs in all of them.
- `lint-md.sh <file>…` fixes what it can in just those files, then prints each problem left as `<file>:<line> <rule>`. In the vault it leaves notes and an idea's docs alone, and still lints the working files of a plan or research folder by the plugin's rules.
- `vault-root.sh` prints your knowledge vault's folder, as your global `CLAUDE.md` names it. It fails one way when no vault is set, and another when one is set but can't be reached. Asked about a folder instead, it says whether Obsidian's command-line tool answers for it as a vault, and whether Bases, the Obsidian feature that draws the lists in a day's note and a hub, is on there.
- `repo-name.sh [path]` prints the name a repo goes by in the vault and in its review files: its hub's name when it has one, else its origin's repo name, else its folder's.
- `vault-note.sh` makes a note from its kind's template, moves or renames one, sets a property or adds to one that holds a list, or adds a line under a heading. It files day notes by year and month, a year's under `daily/past-years/` once it's over. A new plan, research run or idea gets a folder of its own, named for it, and an idea only in a vault that has the idea template. A rename fixes every link to the note. In a new note's name, each character a name can't hold becomes a space. It refuses a name the vault already has, and never writes under `## My notes`.
- `vault-files.sh` says what each file in the vault is: a note, a plan or research folder's working file, a doc in an idea's folder (only in a vault that has the idea template), a template, or anything else. The other vault scripts and `lint-md.sh` ask it, so they all agree on what counts as a note.
- `vault-find.sh [<name>…]` lists the notes for those names, hubs first, each with its type, status and when it was last verified. A plan, research run or idea is found by the files in its folder too. It narrows by type, status or day, and with no name lists every note that fits.
- `vault-check.sh [note]` lists a note's links that don't resolve and says when it links to no hub, unless it's a hub, a day or an idea. A link to an idea counts as one to a hub. With no note, it lists what a tidy looks for across the vault.
- Each vault script stops waiting on `obsidian` after 10 seconds and falls back to plain files, or reports the error if the fallback fails.
- `plan`, `research`, `review`, `release`, `prompt-writer` and `setup` lint the Markdown they write in a repo; `build` lints only plan files and specs.
- When a script fails, the skill tells you why in the script's words.
- `check.py` fails, naming the file, on a shared script that's missing, not executable or run by nothing; a skill running another skill's script, writing `.ai/` files without `lint-md.sh`, or naming `docs/specs`; a host-table CLI flag missing from that CLI's help (checked without reading your user config or hitting the network, and reporting a failing help call directly rather than listing every flag as missing); and a template that markdownlint rejects, ignoring placeholders like `<name>` (reporting a failure whenever markdownlint can't run instead of silently passing). Without `npx`, it skips templates and says so. It holds the vault's preset templates to the same bar, and fails when the preset guide names a kind of note that has no preset template.

## Sketch

```
$ bin/specs-dir.sh ~/code/shop
docs/superpowers/specs
docs/specs
```

## Decisions

- **Shared scripts in the plugin's `bin/`**: Why: each answer has one source, and no skill reaches into another's folder. Not a copy per skill: copies drift.
- **`host.sh` tells a missing `origin` remote apart from an unrecognized host**: Why: local-only repos have no remote to check or host to ask about, and falling through to host CLIs either failed with a confusing question or picked up another remote.
- **`default-branch.sh` falls back locally only when there is no `origin` remote**: Why: new local-only repos have no remote yet, and `branch` already works in them; falling back when `origin` exists but fails would mask a broken remote.
- **Spec folders are found, most specs first, from tracked Markdown only**: Why: repos keep specs in many places, and one script means every skill agrees. The folder with the most specs is the one the team uses, and a plan's own `specs/`, under the gitignored `.ai/`, isn't the repo's.
- **Skills lint only the Markdown they write**: never your own files, like your notes file and `~/.claude/CLAUDE.md`. Why: fixing yours would rewrite your lines. Not a plugin hook: it would run on every edit in every repo, rewriting your Markdown to rules you never picked.
- **Vault notes are never linted, and a plan or research folder's working files still are**: Why: a fix can rewrite lines you wrote in a note, and the preset templates already lint clean. A plan's status, specs, tickets and tasks and a bug's findings are formats the skills read back, the same files as in `.ai/`. An idea's docs are yours, so they're left alone like notes.
- **Skills reach Obsidian only through these scripts**: Why: its command-line tool can also delete notes and run code, so the scripts run only the few commands the vault needs, and one permission covers them.
- **Timed-out `obsidian` commands escalate from `SIGTERM` to `SIGKILL`**: Why: `obsidian` can hang after finishing its work and ignore a plain `kill`, which makes `wait` stall indefinitely until the process is force-killed.
- **`check.py` isolates CLI help calls and catches silent markdownlint runner failures**: Why: reading user config failed inside sandboxes with over a hundred false flag errors, and `npx` exiting non-zero on a network error previously looked identical to a clean lint run with zero errors.
- **The vault's presets ship with the plugin, outside any skill's folder**: Why: `setup` copies them into a new vault and the vault scripts fall back to them, so they belong to neither skill.
- **A repo's own markdownlint setup for files it commits, the plugin's rules for the rest**: Why: committed files face the repo's CI, while `.ai/` files and `CLAUDE.local.md` hold formats the skills read back. Markdownlint's default 80-character limit would hard-wrap plan files, and a required title heading would break `status.md`.

## Out of scope

- Finding a folder's main checkout, its `.ai/` folder and where a skill's files go (the .ai folder spec), the vault's layout and notes (the knowledge vault spec), cleaning up merged branches (the pr spec), and `setup` editing Related repos lines (the setup spec).
- Scripts only one skill runs, which stay in its folder.

## Questions

- This spec runs over 600 words. Cut it? → No, as for the review, daily and plan specs: every line is a behaviour or a Decision made on purpose.
