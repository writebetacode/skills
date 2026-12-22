# Setup

`setup` is how the wbc skills learn about your machine. You run `/wbc:setup` when you install the plugin, and again when you start on another repo or want things checked. It works through, one question at a time: the command-line tools and logins the skills need, which of your repos depend on each other, where each repo's logs, errors and databases are, which sources `daily` reads each morning, the knowledge vault where the skills keep their records, with a note for each tool you use on how agents reach it, the Claude Code setting that lets skills wait for their helpers, and, if you want them, a status line and permission for the skills to merge and release. It shows you every change, and writes nothing until you confirm.

It mostly serves the other skills. `plan`, `research` and `review` follow a change into the related repos it records, `research` reads its debug tools when chasing a bug, `daily` reads its sources, and every skill that keeps records writes into the vault it builds. It asks its questions through `same-page`, and saves tool notes through `vault`.

## Why it exists

None of this is in the code, and most of it differs from one machine to the next: where repos sit on disk, which CLIs are logged in, what a repo's logs are called. Without it, no skill can see that a change to one repo breaks another, and each would have to guess, or ask, where things live. A vault built by hand would differ on every machine, so no skill could count on its layout.

So everything about your machine is learned here, once, and never built into a skill. The plugin stays the same for everyone, and your tools, repos and vault stay yours.

## Repos and tools

It covers the repo you're in, paths you name, or every git repo up to two levels under a folder you name. A rerun also brings in every repo those are already linked to, so adding one repo keeps the rest current.

For tools, it checks git (2.38 or later, which the skills need to tell when a branch's work has merged, squash merges included), Node (22.18 or later, which `wbc`, and so every skill, needs) and its npx, the CLI for each host your repos live on and that you're logged in to it, and Jira's CLI if you use Jira. A repo's host comes from its remote, with an SSH alias resolved to the real hostname; a repo with no remote has no host to check. It never installs anything or logs in for you: for each thing that's missing, it gives you the command to run with `!`.

## Related repos

Two repos are linked only on evidence in their code, like one importing the other's package or calling its API, never on names alone. A wrong link sends `review` and `plan` into repos that don't matter.

A link goes in both repos, since each needs to know about the other: the other repo's name (its remote's owner and repo, else its folder), its path from this one, and how they relate in a few words, like `imports @acme/cart; calls /api/cart/*`.

These lines go in each repo's `CLAUDE.local.md`, never its committed `CLAUDE.md`. The paths are yours, and in a committed file they'd land in every teammate's checkout. They go in the main checkout's copy, with paths relative to it, because that's the one place per repo: Claude Code's worktrees sit inside the main checkout and load its file, while a worktree's own copy would vanish with the worktree.

To keep that file out of git in every repo, it asks once and adds it to your global git excludes, rather than to each repo's `.gitignore`, which you'd commit, or a repo's own exclude file inside `.git/`, which Claude Code protects. With no global excludes file set, it gives you the command to run, since git's default spot for one is protected too. A new `CLAUDE.local.md` in a repo that has only an `AGENTS.md` starts by importing it, since otherwise Claude Code stops reading `AGENTS.md`.

Reruns heal and never remove. A linked repo that moved gets its new path, as long as it's among the repos in this run; one it can't find, or a stale path in a committed `CLAUDE.md`, is reported for you to fix. Other existing lines are never reworded or dropped, and a repo already listed isn't listed twice. A stale path misleads every skill that follows it, while the lines around it may be your own.

## Debug tools

For a repo with no debug tools listed, it proposes lines from what the repo shows and the tools connected in your session, databases read-only, for you to confirm or fill in. `research` reads them when it chases a bug. Dropping these suggestions was turned down once: they're cheap, and run only during setup.

Secrets go in by name, never by value: the variable or secret's name and where it's kept. These files are plain text every session loads, and the vault may sync to your other devices.

## The knowledge vault

The skills that keep records (plans, research, reviews, day notes) need a vault, so with none set, `setup` builds one where you choose: a new or empty folder outside every repo, never a folder of notes you already keep. Outside, because work spans repos and a worktree session can write there directly. It asks whether you use Obsidian, and if so whether the skills should use its command-line tool, which keeps links right when a note moves. Plain Markdown works too.

A new vault gets the plugin's folders, guide, templates and bases, and a note for each repo in the run, carrying the repo's remote so two repos that share a name are told apart; on a clash it asks what to call the new one. For Obsidian, it walks you through turning on the command-line tool, and the Bases plugin that day notes and hubs use to list their notes. It sets Obsidian's own daily notes, templates and link settings to match the layout, so Obsidian's buttons put notes where the skills expect them, unless Obsidian's settings were there already, in which case it tells you which to check. It checks Obsidian through the plugin's own vault commands, never by running Obsidian's command-line tool itself, which can delete notes.

The vault's place, and two lines of rules every session needs, go in a short Vault section of your global `~/.claude/CLAUDE.md`: look in the vault first, save through `wbc:vault`, and never touch a note's My notes. That's how a plain session, with no skill running, knows the vault is there. The other says that asking for a plan always means `plan`: an app can tell its sessions to write plans into a file of its own, and no skill's description won against that on the models tried, while a line in your `CLAUDE.md` did. A rerun offers that line when it's missing. The guide's details load only when something is saved or looked up.

It also gives Claude Code access to the vault folder and the plugin's vault commands in your user settings, so a write there doesn't prompt every time. Only those commands: `wbc` can also merge a PR or run a repo's checks, so a permission for all of it would cover those too. The rule matches any version of the plugin, so an update doesn't bring the prompts back, and a rerun replaces the rules older versions wrote. The settings are yours: you see the change as a diff first, and if the write is refused, since Claude Code protects that file, you get the lines to add by hand.

## Tool notes

Each tool you use, like logs, traces, databases, chat or trackers, gets a note in the vault saying how agents reach it: how to log in and what to do when a login expires, which secrets it needs by name and where they're kept, what it holds and how to query it well, and a quick read-only check that it answers. It starts from the tools already named in your instructions, never asking about those again, then asks which others you use, finds the best way in from what's installed or connected, and runs the check. When the check fails, it says what failed and what would fix it.

A note is read only when its tool is used, so it costs nothing in sessions that don't need it; a single line pointing to it is what loads. Where a line about the tool already exists, that line becomes the pointer: its facts move to the note, and any rule in it, such as what never to write, run or post, stays in the line word for word. Rules have to hold whether or not a session ever opens the note. A repo's committed `CLAUDE.md` is never edited: its facts are copied to the note, and the pointer goes in `CLAUDE.local.md`.

## Daily's sources

It offers each host you're logged into, and each connected chat, docs or ticket tool, as a source for `daily`, and adds only the lines your Daily section lacks.

## Claude Code settings

`plan`, `research` and `review` each hand part of their job to a helper, a fresh agent that drafts or checks with no stake in the answer. Claude Code starts helpers in the background, and while its fork mode is on, as it is by default, an interactive session can't wait for one. The skill's turn ends when the helper starts, and the one its reply starts dropped the steps after it: a review that never wrote its file, a plan that never saved. With fork mode off, the skills wait for each helper's reply and finish in one turn. So `setup` turns fork mode off in your user settings, every run, without asking: every skill that hands work off needs it, and all it costs is Claude starting forks on its own, a kind of helper that copies the conversation, which no wbc skill uses and you can still start yourself. Turning off background tasks altogether would work too, but takes away background shell commands. A value you've set yourself is left as it is.

It also offers a status line: the bar under the prompt showing the folder and worktree you're in, the model and its effort, how full the context is, how much of your 5-hour limit is used and when it resets, and today's estimated spend. It asks first, since you may like another. On a yes, it copies the plugin's status line program into your Claude Code folder and points your settings at the copy. A plugin can't set a status line itself, and its own folder changes with each update, so only a copy stays put. Once copied, it's yours, and no update touches it. A status line you already have is never replaced, and setup only asks when none is set, a rerun included.

It asks, too, whether the skills' merges and releases can go ahead without Claude Code stopping them: merging a pull request, clearing up its merged branch, and tagging and publishing a release. The skills wait for your go as ever, but Claude Code can then stop the command for a second yes, or block it. That stop is a safeguard you may want to keep, so the permission is never added unasked, and covers those commands alone. Once it's there, a rerun doesn't ask. Permissions you gave the hosts' own tools stay, since Claude can still run those tools directly.

These changes go in the same settings diff as the vault access, with the copy listed as a new file. They're worked out once more right before they're written, so a setting you changed meanwhile isn't put back. Fork mode goes off from the next session you start.

## Writing it all

Every change is shown, file by file, and nothing is written until you confirm. Then it writes in an order that keeps each step safe: git's excludes before any `CLAUDE.local.md`; the vault's folders before your global instructions name it, since a section naming a missing folder would stop every skill that saves; and the vault access before the tool notes, so those writes don't prompt. A failed write stops it there, and a refused write to your global instructions gets you the sections to paste.

A worktree session that can't edit the main checkout's file writes it with a shell command. If that's refused too, it stops and says so, never falling back to the worktree's copy.

Its reply covers each check and fix, what was written where, what wasn't and why, and what's left for you.

Lines go into an existing file through a command that adds only what's missing under its heading, so a file Claude Code won't let it edit directly is never retyped whole, where one slip could change a line you wrote.

## Reruns

Besides repos and sources, a rerun checks the vault. A missing folder or preset is added, never over a file that's there. A kind of note the plugin has gained since the vault was built gets its template and a row in your guide, and nothing else in the guide changes; a kind you took out of your guide yourself, keeping its template, stays out. The template you kept is how a rerun tells your choice from something new. A folder of yours the layout doesn't know is never named or touched.

A rerun also warns when Obsidian's daily notes use a date format other than the vault's year and month folders, since its button would then make a second day note beside the one `daily` files. The setting is yours, so it tells you rather than changing it. Dropping these Obsidian checks was turned down once: they're short, and catch quiet breakage. It makes any missing repo note, checks the vault access and fork mode setting still hold, and that Obsidian's command-line tool still answers if your vault uses it, offering to turn it on again or stop using it.

## What it never does

- Start on its own. It writes into many repos, your git config, your Claude Code settings and your vault, so only you start it.
- Edit a repo's committed `CLAUDE.md`, `AGENTS.md`, `.gitignore` or Claude Code settings, or remove or reword a line you wrote.
- Replace a status line or setting you already have.
- Take on a second job. It used to learn repo rules from your corrections and draft issues about the plugin; those were second jobs, and a separate skill for them would add a description to every session, so they're shelved for now.
- Port a vault you already use into the plugin's layout, or turn the vault off. Every skill that keeps records needs a vault, so records live in one place.
