# Setup

`setup` records what the other skills need from your machine: your CLIs, which repos depend on each other, where their logs and errors are, `daily`'s sources and your knowledge vault, where the skills keep their records. Rerun it to add repos, heal stale ones or check the vault.

## Why

None of it is in the code, and paths differ per machine. Without it, `plan`, `research` and `review` can't follow a change into the repos it touches, and a hand-built vault would differ on every machine.

## What

It writes related repos and debug tools into each repo's `CLAUDE.local.md`, and `daily`'s sources and the vault's section into `~/.claude/CLAUDE.md`. It covers the repo you're in, paths you name, or every git repo two levels under a folder you name; a rerun adds those already linked.

## Behaviour

- It asks one thing at a time, then shows every change and writes only once you confirm. A failed write stops it; a refused one gets you the lines to paste.
- It checks git (2.38 or later), each host's CLI, Jira's if you use it, jq and npx, giving install links or login commands to run with `!`, never running them. A local-only repo skips the host check.
- Links come only from evidence in the code, in both repos' files. Moved repos get their new paths; ones it can't find are reported.
- A repo with no debug tools gets proposed lines to confirm, secrets by name only.
- A rerun keeps existing lines and never lists a repo twice. A new `CLAUDE.local.md` beside only `AGENTS.md` imports it first.
- An existing `## Daily` only gains missing sources.
- With no vault set, it builds one where you choose, a new or empty folder, with the plugin's folders, guide, templates and a hub per repo, sets Obsidian's command-line tool up if you use it, writes a short `## Vault` section, and gives Claude Code access to the folder.
- A leftover `Notes:` line goes from `daily`'s sources.
- Each tool you use (logs, databases, chat, trackers) gets a hub saying how agents reach it, log in, query it and check it read-only, with a line in `CLAUDE.md` pointing there.
- A rerun checks the vault's layout, adds hubs for new repos and templates for kinds that have none, never overwriting one.

## Sketch

```md
## Related repos
- acme/web (../web): imports @acme/cart; calls /api/cart/*

## Debug tools
- Logs: `kubectl logs -n shop deploy/api --since=24h`
```

## Decisions

- **Links in each repo's `CLAUDE.local.md`, both ways, in the main checkout, out of git through your global excludes**: Why: paths differ per machine, each repo needs to know about the other, worktrees load the main checkout's copy, and one excludes change covers every repo without touching a committed file or protected `.git/`.
- **Heal, never remove**: Why: a stale path misleads `plan`, `research` and `review`, and the sections may hold lines you wrote.
- **Links only from code evidence, secrets only by name**: Why: a wrong link sends `review` and `plan` into repos that don't matter, and these files load as plain text in every session.
- **Only you start it, and it has one job**: Why: it writes into many repos, your git config and your vault; learning rules or migrating notes were second jobs, and a separate skill would add a description to every session. Everything about your machine is learned here, never built into a skill.
- **The vault is required, its place and rules in your global `CLAUDE.md`, its access through Claude Code's settings, shown first**: Why: plans, research, reviews and day notes live only there, a plain session must know the vault is there, and the settings are yours.
- **A rerun adds a kind the plugin gained and leaves one you took out**: Why: an older vault would never get it otherwise, and the template you kept tells your choice from something new.
- **A tool's rules stay in `CLAUDE.md`, its facts move to a hub**: Why: rules must hold whether or not a session looks anything up.

## Out of scope

- Editing a repo's committed `CLAUDE.md`, `AGENTS.md` or `.gitignore`.
- Porting a vault you already use into the plugin's layout.
- Moving records between a repo's `.ai/` and the vault, and turning the vault off.
- Moving a whole tool section out of `CLAUDE.md` into a hub, and naming a folder of yours where a new kind of note would go, a kind with no template, or a kind your guide files somewhere other than the layout: the scripts keep the layout whatever the guide says.

## Questions

- Does a settings change stop the prompts for a folder outside every repo? → Yes, tried in a scratch project.
- Over 600 words before. Cut it? → Cut, with related decisions grouped, but it still runs past 600: every decision that still holds stays, as agreed with the lean-skills request.
