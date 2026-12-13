# Setup

`setup` records what the other skills need from your machine: your CLIs, which repos depend on each other, where their logs and errors are, `daily`'s sources and, if you want one, your knowledge vault. Rerun it to add repos, heal stale ones or check the vault.

## Why

None of it is in the code, and paths differ per machine. Without it, `plan`, `research` and `review` can't follow a change into the repos it touches. And a vault set up by hand would differ on every machine, so no skill could count on where anything lives.

## What

It writes related repos and debug tools into each repo's `CLAUDE.local.md`, and `daily`'s sources and the vault's section into your global `~/.claude/CLAUDE.md`. It builds the vault in a folder you choose and gives Claude Code access to it. It covers the repo you're in, plus paths you name or every git repo up to two levels under a folder you name. A rerun adds those already linked.

## Behaviour

- It asks one thing at a time (repos, tools, links, debug tools, the vault, `daily`'s sources), then shows every change and writes once you confirm.
- It checks git (2.38 or later), each host's CLI, Jira's if you use it, jq and npx. For a local-only repo with no `origin` remote, it skips the host and login check instead of asking which host it uses. It gives you the install link or a login command to run with `!`, and never runs either.
- A repo with no debug tools listed gets proposed lines for its logs and errors, to confirm or fill in.
- A rerun keeps existing lines and never lists a repo twice.
- A linked repo that moved gets its new path in every `CLAUDE.local.md`. It reports one it can't find, or a stale path in a committed `CLAUDE.md`, for you to fix.
- A new `CLAUDE.local.md` in a repo with only `AGENTS.md` imports `AGENTS.md` first, so Claude keeps reading it.
- An existing `## Daily` section only gains missing source lines. Your answer about notes replaces its `Notes:` line.
- Refuse its write to `~/.claude/CLAUDE.md`, and you get the section to paste.
- A failed write stops it. Its reply lists the tool checklist, lines added per file, anything not written, and what's left for you.
- It asks whether you want a knowledge vault, and where. A new one gets the plugin's folders, guide and templates, and a hub for each repo it links (setting a hub's `origin` property only when the repo has an `origin` remote).
- It asks whether you use Obsidian, and whether the skills should use its command-line tool. If so, it walks you through turning the tool on and checks that it answers.
- It writes a short `## Vault` section into your global `~/.claude/CLAUDE.md`: where the vault is, whether it's an Obsidian vault with the command-line tool on, and the few rules every session needs.
- It gives Claude Code access to the vault, so a write there doesn't prompt each time. Refuse that change, and you get the lines to add yourself.
- With a vault, `daily`'s notes are the vault's day notes, so its `Notes:` line goes, shown first like any change.
- A vault you already use is ported into a new one in the plugin's layout, and the old one is never changed. Day notes come over as they are, each into its year and month folder. A note about a repo, feature, topic, tool or person becomes that hub, with your text word for word under `## My notes`. A list of to-dos becomes one note per item, in your words. A folder your own skills write to comes over as it is.
- When it can't tell where an old note belongs, it asks you. It shows the whole mapping, which you can change, before it writes anything.
- Turning the vault on moves each repo's `.ai/` plans, research and reviews into it, with every move shown first. Reviews land in active, merged or closed by their PR's state. After moving, it removes any emptied area folders, and removes `.ai/.gitignore` and `.ai/` too when nothing else remains in `.ai/`. A rerun does the same for any repo it covers whose `.ai/` still holds some.
- Turning it off moves work in progress back to each repo's `.ai/`: open plans, and reviews still active. Finished records, hubs and to-dos stay in the vault.
- With a vault, it asks which tools you use (logs, traces, databases, chat, trackers and the like), finds the best way in for each from what's installed, connected or set in your environment, and checks it with a read-only call.
- Each of those tools gets a hub saying how agents reach it, how to log in and what to do when a login expires, which secrets it needs by name and where they're kept, what it holds and how to query it well, and a quick read-only check. It also gets one line in `CLAUDE.md` pointing to that hub.
- When `CLAUDE.md` already has a section for one of them, it offers to move that section's facts into a hub, one section at a time, and leaves the tool's rules where they are.
- With a vault, a debug tool it already found for a repo isn't asked about again: it gets a hub like the rest, and its line under the repo's debug tools points there.
- A rerun checks that the vault still has the layout's folders and says where the guide differs from the layout, and when Obsidian's Daily notes don't file notes by year and month, so its button would make a second day note. It adds hubs for new repos, adds a template only for a kind of note that has none, and never overwrites one.
- A kind of note the plugin gained since the vault was built, one its guide doesn't name and that has no template there, gets its template and its row in the guide, shown first like any change. A kind you took out of the guide yourself, keeping its template, is only mentioned. When a folder of yours already sits where the new kind would live, like your own `ideas/`, it adds nothing for that kind and leaves your folder as it is. It says so, and once you rename yours, the next rerun adds the kind.

## Sketch

A repo's `CLAUDE.local.md`. A link names the other repo by its origin's owner/repo, or its folder.

```md
## Related repos
- acme/web (../web): imports @acme/cart; calls /api/cart/*

## Debug tools
- Logs: `kubectl logs -n shop deploy/api --since=24h`
- Database: read-only replica via `psql $REPLICA_URL`
```

The vault's section in `~/.claude/CLAUDE.md`:

```md
## Vault
- Knowledge: ~/vault (Obsidian, with its command-line tool)
- Look in the vault first, save what's worth keeping through `wbc:vault`, and never touch a note's `## My notes`.
```

## Decisions

- **Links in each repo's `CLAUDE.local.md`, both ways**: Why: paths differ per machine, so they'd be wrong in the committed `CLAUDE.md`; each repo needs to know about the other.
- **Written to the main checkout, paths relative to it**: Why: one place per repo, which its worktrees load too; a worktree's copy would vanish with it.
- **Heal, never remove**: Why: a stale path misleads `plan`, `research` and `review`, and the sections may hold lines you wrote.
- **Out of git through your global excludes file**: Why: one change covers every repo. Not a repo's `.gitignore`, which you'd commit, or `.git/info/exclude`, which Claude Code protects, like git's default excludes file. With none set, you get the command.
- **Links only from evidence in the code, confirmed by you**: package dependencies, API calls, shared schemas or topics, compose files, submodules. Why: a wrong link sends `review` and `plan` into repos that don't matter.
- **Databases and secrets by variable or secret name, never a value**: Why: `CLAUDE.local.md` is plain text every session loads, and a vault syncs to your other devices.
- **Only you start it**: Why: it writes into many repos, your git config and your vault.
- **One job: setting up what the skills need on this machine**: your tools, repos, sources and vault. Why: learning rules from sessions, drafting wbc issues and migrating `## Recap` sections were second jobs. Not a separate `learn` skill: one more description in every session.
- **Everything about your machine is learned here, never built into a skill**: Why: the plugin stays the same for everyone, and your tools, repos and vault stay yours.
- **The vault is opt-in**: Why: with none set every skill keeps its files in each repo's `.ai/` as before, so nobody has to adopt it to use the plugin. Only reviews change there: they're filed under active, merged and closed, the same as in a vault.
- **Empty `.ai/` shells go once their records move into the vault**: Why: leaving empty subfolders and `.ai/.gitignore` behind only litters the repo, and turning the vault off recreates `.ai/.gitignore` automatically. Any file that didn't move stays untouched.
- **A rerun adds a kind the plugin gained, and leaves one you took out**: Why: a vault built before the plugin gained a kind would never get it otherwise, and the template you kept is how a rerun tells your choice from something new. Not rewriting the guide: it's yours, so the new kind's row is only added.
- **A vault is ported into a new one, never changed in place**: Why: nothing is lost, and you can compare the two.
- **The vault's place and rules in your global `CLAUDE.md`**: Why: that's how a plain session, with no skill running, knows the vault is there. The guide's details load only when something is saved or looked up.
- **Access through Claude Code's own settings, shown first**: Why: without it every write to the vault prompts, and the settings are yours to change.
- **A tool's rules stay in `CLAUDE.md`, and its facts move to a hub**: Why: what never to write, run or post must hold whether or not a session looks anything up, while how to reach the tool is only needed when it's used.

## Out of scope

- Editing a repo's committed `CLAUDE.md`, `AGENTS.md` or `.gitignore`.
- Changing an existing vault in place, beyond what a rerun adds: folders, templates, hubs and a new kind's row in the guide.

## Questions

- Does a settings change really stop the prompts for a folder outside every repo? → Yes, tried in a scratch project: an allow rule for the vault's folder lets a session read and write there in the default mode, and a rule for each shared script runs it whatever the plugin's version.
- A kind you took out of the guide and whose template you deleted too: is it offered again on each rerun? → Yes, as a new kind, shown with every other change before anything is written, so you can leave it out of the list each time.
- This spec runs over 600 words. Cut it? → No, as for the review, daily and plan specs: every line is a behaviour or a Decision made on purpose.
