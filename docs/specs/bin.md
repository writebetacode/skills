# Shared scripts

The plugin's `bin/` folder holds the scripts more than one skill runs, so each shared answer has one source: a repo's main checkout, related repos, host, default branch and spec folders, a new branch, where a skill keeps its records, whether Markdown lints clean, and where your knowledge vault is and how its notes are made, moved, found and checked.

## Why

Skills working out the same answer their own way drift apart, and outside this repo nothing linted the Markdown the skills wrote. Mechanical steps written as prose cost words on every run and still get done differently each time.

## What

Each script prints one answer, or does one mechanical job, for any skill that asks; a failing script's words reach you through the skill. `scripts/check.py` checks, before each commit here, that skills run them the right way.

## Decisions

- **Shared scripts in `bin/`, presets outside any skill's folder**: Why: one source per answer, since copies drift, and `setup` and the vault scripts both read the presets.
- **New branches come from a script, not a skill**: `new-branch.sh` cuts a branch from origin's default branch, fetched, or from a branch you stack on, never tracking its base. Why: the job is mechanical, and a skill for it cost a description in every session and a step in every build. Not left to the model: branches cut from a stale local default start behind.
- **Local-only repos told apart**: `host.sh` separates a missing `origin` from an unknown host, and `default-branch.sh` falls back locally only with no `origin`. Why: a local-only repo has no host to ask about, and falling back when `origin` is broken would hide it.
- **Spec folders found from tracked Markdown, most specs first**: Why: repos keep specs in many places, and the gitignored plan folder isn't the repo's.
- **Skills lint only what they write, by the right rules**: never your own files or vault notes, but a plan or research folder's working files. Why: fixing yours would rewrite your lines, and plan files hold formats the skills read back.
- **Obsidian only through these scripts, a hung call killed**: Why: its tool can delete notes and run code, and it can hang and ignore a plain kill.

## Acceptance criteria

- `new-branch.sh <name> [base]` makes the branch from fetched `origin/<default>`, or the stacked base, carrying uncommitted changes; a name taken here or on origin stops it with a message, and with no `origin` it works from local branches.
- `main-checkout.sh`, `related-repos.sh`, `host.sh`, `default-branch.sh`, `specs-dir.sh` and `repo-name.sh` each print one answer about a repo, and fail with words a skill can pass on.
- `record-dir.sh` prints where a skill keeps its records in the vault, and fails pointing to `/wbc:setup` when no vault is set.
- `lint-md.sh` fixes what it can and prints what's left as `<file>:<line> <rule>`, skipping vault notes.
- The vault scripts make, move, rename, find and check notes, never write under `## My notes`, and fall back to plain files when `obsidian` hangs.
- `check.py` fails, naming the file, on a shared script that's missing, not executable or unused; a skill running another skill's script or naming `docs/specs`; a host-table flag a CLI's help lacks; or a template markdownlint rejects.

## Out of scope

- The `branch` skill: skills and you cut branches with `new-branch.sh`.
- Keeping records in a repo's `.ai/` folder, the vault's layout (the knowledge vault spec), branch cleanup (the pr spec), and scripts one skill runs.

## Questions

- What happens to the `branch` skill's own spec? → It goes with the skill: its one decision, the fetched default branch, is the new-branch Decision here.
