# Setup

`setup` records what the other skills need from your machine: your CLIs, which repos depend on each other, where their logs and errors are, `daily`'s sources and your knowledge vault, where the skills keep their records. Rerun it to add repos, heal stale ones or check the vault.

## Why

None of it is in the code, and paths differ per machine. Without it, `plan`, `research` and `review` can't follow a change into the repos it touches, and a hand-built vault would differ on every machine.

## What

It writes related repos and debug tools into each repo's `CLAUDE.local.md`, and `daily`'s sources and the vault's section into `~/.claude/CLAUDE.md`. It covers the repo you're in, paths you name, or every git repo two levels under a folder you name; a rerun adds those already linked. With no vault, it builds one where you choose.

## Decisions

- **Links in each repo's `CLAUDE.local.md`, both ways, in the main checkout, out of git through your global excludes**: Why: paths differ per machine, each repo needs to know about the other, worktrees load the main checkout's copy, and one excludes change covers every repo without touching a committed file.
- **Heal, never remove**: Why: a stale path misleads `plan`, `research` and `review`, and the sections may hold lines you wrote.
- **Links only from code evidence, secrets only by name**: Why: a wrong link sends `review` and `plan` into repos that don't matter, and these files load as plain text in every session.
- **Only you start it, and it has one job**: Why: it writes into many repos, your git config and your vault. Everything about your machine is learned here, never built into a skill.
- **The vault is required, its place and rules in your global `CLAUDE.md`**: Why: plans, research, reviews and day notes live only there, and a plain session must know the vault is there.
- **A rerun adds a kind the plugin gained and leaves one you took out**: Why: an older vault would never get it otherwise.
- **A tool's rules stay in `CLAUDE.md`, its facts move to a hub**: Why: rules must hold whether or not a session looks anything up.

## Acceptance criteria

- It asks one thing at a time, shows every change, and writes only once you confirm; a refused write gets you the lines to paste.
- It checks git, each host's CLI, Jira's if you use it, jq and npx, giving install links or login commands to run with `!`, never running them.
- Related repos come only from evidence in both repos' code; moved repos get their new paths, and ones it can't find are reported.
- A rerun keeps existing lines and never lists a repo twice; an existing `## Daily` only gains missing sources.
- A new vault gets the plugin's folders, guide, templates and a hub per repo, a short `## Vault` section, and Claude Code access to its folder.
- Each tool you use gets a hub saying how agents reach it and check it read-only.

## Out of scope

- Editing a repo's committed `CLAUDE.md`, `AGENTS.md` or `.gitignore`.
- Porting a vault you already use into the plugin's layout, and turning the vault off.
