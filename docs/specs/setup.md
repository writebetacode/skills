# Setup

`setup` is how the wbc skills learn about your machine. You run `/wbc:setup` in each AI tool you use, when you install the plugin there, and again when you start on another repo or want things checked. It works through, one question at a time: the command-line tools and logins the skills need, which of your repos depend on each other, where each repo's logs, errors and databases are, which sources `daily` reads each morning, the knowledge vault where the skills keep their records, with a note for each tool you use on how agents reach it, what the AI tool it runs in is good at, and that tool's own settings. It shows you every change, and writes nothing until you confirm.

It mostly serves the other skills. `plan`, `research` and `review` follow a change into the related repos it records, `research` reads its debug tools, `daily` its sources, `plan` and `daily` the AI tools you've set up, and every skill that keeps records writes into the vault it builds.

## Why it exists

None of this is in the code, and most of it differs from one machine to the next: where repos sit on disk, which CLIs are logged in, what a repo's logs are called. Without it, no skill can see that a change to one repo breaks another, and each would have to guess, or ask, where things live. A vault built by hand would differ on every machine.

So all of it is learned here, once, and never built into a skill.

## Repos and tools

It covers the repo you're in, paths you name, or every git repo up to two levels under a folder you name. A rerun also brings in every repo those are already linked to, so adding one repo keeps the rest current.

For tools, it checks git (2.38 or later, which the skills need to tell when a branch's work has merged, squash merges included), Node (22.18 or later, which `wbc`, and so every skill, needs) and its npx, the CLI for each host your repos live on and that you're logged in to it, and Jira's CLI if you use Jira. A repo's host comes from its remote, an SSH alias resolved to the real hostname; one with no remote has none to check. It never installs or logs in for you: for each thing missing, it gives you the command to run with `!`.

## Related repos

Two repos are linked only on evidence in their code, like one importing the other's package or calling its API, never on names alone. A wrong link sends skills into repos that don't matter.

A link goes in both repos, since each needs to know about the other: the other repo's name (its remote's owner and repo, else its folder), its path from this one, and how they relate in a few words, like `imports @acme/cart; calls /api/cart/*`.

These lines go in each repo's `CLAUDE.local.md`, never its committed `CLAUDE.md`. The paths are yours, and in a committed file they'd land in every teammate's checkout. They go in the main checkout's copy, with paths relative to it, because that's the one place per repo: Claude Code's worktrees sit inside the main checkout and load its file, while a worktree's own copy would vanish with the worktree.

To keep that file out of git in every repo, it asks once and adds it to your global git excludes, rather than to each repo's `.gitignore`, which you'd commit, or a repo's own exclude file inside `.git/`, which Claude Code protects. With no global excludes file set, it gives you the command to run, since git's default spot for one is protected too. A new `CLAUDE.local.md` in a repo that has only an `AGENTS.md` starts by importing it, since otherwise Claude Code stops reading `AGENTS.md`.

Reruns heal and never remove. A linked repo that moved gets its new path, as long as it's among the repos in this run; one it can't find, or a stale path in a committed `CLAUDE.md`, is reported for you to fix. Other existing lines are never reworded or dropped, and a repo already listed isn't listed twice. A stale path misleads every skill that follows it, while the lines around it may be your own.

## Debug tools

For a repo with no debug tools listed, it proposes lines from what the repo shows and the tools connected in your session, databases read-only, for you to confirm or fill in. `research` reads them when it chases a bug. Dropping these was turned down once: they're cheap, and run only here.

Secrets go in by name, never value: the name and where it's kept. These files are plain text every session loads, and the vault may sync to your other devices.

## The knowledge vault

The skills that keep records (plans, research, reviews, day notes) need a vault, so with none set, `setup` builds one where you choose: a new or empty folder outside every repo, never a folder of notes you already keep. Outside, because work spans repos and a worktree session can write there directly. It asks whether you use Obsidian, and if so whether the skills should use its command-line tool, which keeps links right when a note moves. Plain Markdown works too.

A new vault gets the plugin's folders, guide, templates and bases, and a note for each repo in the run, carrying the repo's remote so two repos that share a name are told apart; on a clash it asks what to call the new one. For Obsidian, it walks you through turning on the command-line tool, and the Bases plugin that day notes and hubs use to list their notes. It sets Obsidian's own daily notes, templates and link settings to match the layout, so Obsidian's buttons put notes where the skills expect them, unless Obsidian's settings were there already, in which case it tells you which to check. It checks Obsidian through the plugin's own vault commands, never by running Obsidian's command-line tool itself, which can delete notes.

The vault's place, and two lines of rules every session needs, go in a short Vault section of your global instructions: look in the vault first, save through `wbc:vault`, and never touch a note's My notes. That's how a session with no skill running knows the vault is there. The other says that asking for a plan always means `plan`: an app can tell its sessions to write plans into a file of its own, and no skill's description won against that on the models tried, while a line in those instructions did. A rerun offers that line when it's missing. The guide's details load only when something is saved or looked up.

## Tool notes

Each tool you use, like logs, traces, databases, chat or trackers, gets a note in the vault saying how agents reach it: how to log in and what to do when a login expires, which secrets it needs by name and where they're kept, what it holds and how to query it well, and a quick read-only check that it answers. It starts from the tools already named in your instructions, never asking about those again, then asks which others you use, finds the best way in from what's installed or connected, and runs the check. When the check fails, it says what failed and what would fix it.

A note is read only when its tool is used, so it costs nothing in sessions that don't need it; a single line pointing to it is what loads. Where a line about the tool already exists, that line becomes the pointer: its facts move to the note, and any rule in it, such as what never to write, run or post, stays in the line word for word. Rules have to hold whether or not a session ever opens the note. A repo's committed `CLAUDE.md` is never edited: its facts are copied to the note, and the pointer goes in `CLAUDE.local.md`.

## Daily's sources

It offers each host you're logged into, and each connected chat, docs or ticket tool, as a source for `daily`, and adds only the lines your Daily section lacks.

## Each AI tool sets itself up

Setup does its work for the AI tool it runs in: Claude Code or the Antigravity CLI for now. It writes that tool's global instructions and settings, and never another's. It used to write Claude Code's whichever tool ran it. One run covering every tool was turned down, since a tool knows best what it can do. In a tool it doesn't know, it says so and changes nothing.

Sections another tool's instructions already have, like the vault's place, are offered as they stand rather than asked again. Two tools can share one instructions file through a link; then there's nothing to add. What's in each repo stays in one file, since the skills read it by name and a copy per tool would drift.

The tool also gets a note in the vault saying what it's good at, which is how `plan` knows it can suggest it. It drafts that from what it can do that others may not, like making images, and from the models it has now, each with how it knows. You check it before it's saved, because a tool flatters itself. Running setup there is what puts a tool on the list. Being installed isn't enough, since work given to it sends your code to its maker.

## The tool's own settings

Setup lets the tool write in the vault folder and run the plugin's vault commands without a prompt every time. Only those commands: `wbc` can also merge a PR or run a repo's checks, so a permission for all of it would cover those too. An update doesn't bring the prompts back, and a rerun replaces the rules older versions wrote.

It asks, too, whether the skills' merges and releases can go ahead without the tool stopping them: merging a pull request, clearing up its merged branch, and tagging and publishing a release. The skills wait for your go as ever, but the tool can then ask for a second yes, or block the command. You may want to keep that safeguard, so the permission is never added unasked, and covers those commands alone. Once it's there, a rerun doesn't ask. Permissions you gave the hosts' own tools stay, since the agent can still run those directly.

Two more are for Claude Code alone. `plan`, `research` and `review` each hand part of their job to a helper, a fresh agent with no stake in the answer. While Claude Code's fork mode is on, as it is by default, an interactive session can't wait for one: the skill's turn ends when the helper starts, and the one its reply starts dropped the steps after it, like a review that never wrote its file. So `setup` turns fork mode off without asking: all it costs is Claude starting forks on its own, which no wbc skill uses. Turning off background tasks would take away background shell commands too. The Antigravity CLI has no such setting, so there a skill picks up when its helper replies.

It also offers a status line: the folder and worktree you're in, the model and its effort, how full the context is, how much of your 5-hour limit is used and when it resets, and today's estimated spend. It asks, and only when none is set. On a yes, it copies the plugin's program into your Claude Code folder, since the plugin's own changes with each update, and the copy is yours. It reads what only Claude Code hands it, so no other tool is offered it.

You see it all as one diff first, worked out again right before it's written, so a setting you changed meanwhile stays, as does any you'd set yourself. When the tool refuses the write, you get the lines to add by hand. Fork mode goes off from the next session you start.

## Writing it all

Every change is shown, file by file, and nothing is written until you confirm. Then it writes in an order that keeps each step safe: git's excludes before any `CLAUDE.local.md`; the vault's folders before your global instructions name it, since a section naming a missing folder would stop every skill that saves; and the vault access before the tool notes, so those writes don't prompt. A failed write stops it there, and a refused write to your global instructions gets you the sections to paste. Its reply says what was written where, what wasn't and why, and what's left for you.

A worktree session that can't edit the main checkout's file writes it with a shell command, or stops and says so, never falling back to the worktree's copy.

Lines go into an existing file through a command that adds only what's missing under its heading, so it's never retyped whole, where one slip could change a line you wrote.

## Reruns

Besides repos and sources, a rerun checks the vault. A missing folder or preset is added, never over a file that's there. A kind of note the plugin has gained since the vault was built gets its template and a row in your guide, and nothing else in the guide changes; a kind you took out of your guide yourself, keeping its template, stays out. The template you kept tells your choice from something new. A folder of yours is never touched.

A rerun also warns when Obsidian's daily notes use a date format other than the vault's year and month folders, since its button would then make a second day note beside the one `daily` files. The setting is yours, so it tells you rather than changing it. These checks stay because they catch quiet breakage. It makes any missing repo note, offers to correct the AI tool's own note where it no longer holds, and checks that the tool's settings still hold and that Obsidian's command-line tool still answers if your vault uses it, offering to turn it on again or stop using it.

## What it never does

- Start on its own. It writes into many repos, your git config, your AI tool's settings and your vault, so only you start it.
- Set up an AI tool other than the one it runs in, or start one.
- Edit a repo's committed `CLAUDE.md`, `AGENTS.md`, `.gitignore` or Claude Code settings, or remove or reword a line you wrote.
- Take on a second job. Learning repo rules from your corrections and drafting issues about the plugin are shelved for now: a skill of their own would add a description to every session.
- Port a vault you already use into the plugin's layout, or turn the vault off, since every skill that keeps records needs one.
