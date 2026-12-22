# Shared scripts

The shared scripts are small shell scripts that more than one skill runs, for answers and jobs that must come out the same every time. They tell a skill facts about a repo, start a branch and clean up after a merge, find, make, move and check notes in your knowledge vault, and lint the Markdown the skills write. Each one prints one answer or does one job for whichever skill asks. They're for the skills and whoever maintains them; you'd rarely run one yourself.

## Why scripts and not skill text

Skills that work out the same answer their own way drift apart. One finds a repo's specs in one folder while another starts a second folder beside it. With one script per answer, every skill agrees, and a fix lands everywhere at once.

Mechanical steps written out as prose also cost words every time a skill loads, and the model still carries them out a little differently each run. A script costs nothing until it runs, and does the same thing every time. So a rule every skill needs lives in one place: one shared script when it's mechanical, and words in the skills only where judgment is needed, like what's worth keeping or what a finding means.

Markdown was the plainest case. This repo lints its own Markdown on every edit, but outside it nothing linted the specs, changelogs and plan files the skills wrote, so the linter became a shared script the skills run on what they write.

A script only one skill runs stays with that skill; only what more than one skill needs is shared. No skill runs another skill's script, so no skill depends on another's files. The vault's starting kit sits outside every skill for the same reason: `setup` copies it into a new vault, and the vault scripts fall back to it.

That now goes for every step that comes out the same every time, not only the ones several skills share: a skill's own mechanical step is a script in its folder, and a step that's partly judgment splits, the script doing the mechanical part and the model the rest.

## What every script keeps to

- It runs on macOS and Linux alike, using only what both the BSD tools on a Mac and the GNU tools elsewhere support, since the skills run on both.
- It prints one answer or does one job, and fails in words a skill can pass on to you as they stand.
- Where you'd act differently on them, it tells apart nothing being set from something set but broken: no vault from a vault it can't reach, or no remote from a host it can't recognize.
- Something runs it, a skill, another script or `wbc`. This repo's own check fails on a shared script that's missing, can't run or that nothing runs, and on a skill that runs another skill's script.

## Repo facts

These answer what every skill asks about a repo: where its main checkout is, which repos it's related to, which host it's on, what its default branch is, where its specs live, and what it's called in the vault.

A Claude Code worktree, even one already removed, maps to the main checkout it came from, since that's where the repo's local notes for Claude live, which `setup` writes and every worktree session loads. A repo's related repos are read in one place from the lines `setup` writes, so every skill that follows a change into other repos follows it into the same ones. The host is judged from the remote's host name alone, since a repo's path can name the other host. The default branch is read fresh from the remote each time, since a repo that was pushed rather than cloned has no local record of it.

A repo with no remote yet, common for new local work, is told apart from a remote on a host it can't recognize: the first has no host to ask about, so the skills treat it as local-only, while for the second, the skill asks you which host it is. The default branch falls back to local branches only when there's no remote at all, since falling back when the remote is broken would hide that it's broken.

Spec folders are found from the Markdown the repo tracks, most specs first, wherever they sit. Repos keep specs in many places, the folder with the most specs is the one the team uses, and a folder git ignores is never the repo's. A repo with none gets the folder a new spec would start in, for `plan`, or nothing, for a skill that only reads specs: `review`, once handed a folder that wasn't there, reported it missing. A repo's name in the vault comes from the hub whose remote matches it, so every checkout of one repo lands on the same hub whatever its folder is called.

A branch's ticket is read by one rule all the skills share. A repo's host name resolves an SSH alias to the real host, and the related repo whose remote matches a URL is found the same way repo names are matched, so an SSH and an HTTPS address for one repo agree.

## Branches

A new branch always starts from the remote's default branch, fetched first, even when the caller names the default, so new work never starts on a stale local copy, as tasks once did, starting out behind. A caller can stack it on another branch instead. Uncommitted changes come along, and ones that clash stay where they are, never stashed or thrown away. A name already taken, here or on the remote, stops it. The new branch doesn't track the branch it started from, so a plain push or pull never lands there by accident.

This used to be a skill. It became a script because there's no judgment in it, and the skill cost a description in every session and a step in every build.

Cleaning up after a merge is shared too. It deletes a local branch only once its work is in the default branch, squash merges included, never one checked out in a worktree, and says why it kept each branch it kept. The `pr` spec says why it works that way.

A throwaway copy of a checkout, for a proof or a test run, is made the same way by every skill that needs one: detached, under the temp folder, and carrying the checkout's uncommitted and new files when asked, without touching them. Only a copy it made can be removed through it, and from any folder, since the copy knows its own repo: a skill's shell often sits outside the repo by then, and needing to be inside it cost a retry each time. A finished PR review is filed the same way whichever skill files it: its copy of the code removed, never by force, and its file moved under merged or closed. That one touches a repo as well as the vault, so it sits outside the vault scripts and asks first, like the commands it replaced.

## The vault

These are how skills make, move, rename and mark notes, and how they find and check them. They know where your vault is from the vault section of your global `CLAUDE.md`, where each skill keeps its records, and what each file in the vault is: a note, a record's working file, an idea's doc or a template. That last answer comes from one place, so every vault script and the linter agree on what counts as a note. A plan or research kept in an idea's folder is told from the idea's docs by its own note, which says what it is from the moment it's made. Taken for docs, those records were never linted, never found, and were called hubless when they weren't. That last one was a fault of its own: the check gave its verdict on a file it had never read, so now it says when it's handed something that isn't a note.

A new note starts from your vault's template for its kind, else the plugin's, and a name another note already has is refused, pointing to that note instead. A rename fixes every link to the note. Moving or renaming a plan, a research run or an idea takes its whole folder along. Changes go one line or one property at a time, and never under a note's My notes section. Two sessions changing the same note at once both land.

Finding notes puts hubs first, then ranks by how closely each matches: its name or other names, then what it's about, then its text, newest first. A plan or research folder counts its files' text as its own, and text matches are capped so a common word can't bury the rest. Checking reads links the way Obsidian does, and adds Obsidian's own view when its command-line tool is on.

With a vault set, these scripts change nothing outside it, even through a path that climbs out of it. `setup` lets them run without asking, and that limit is what keeps the permission from reaching any other file.

Obsidian's command-line tool is reached only through these scripts, which run only the few commands the vault needs. The tool can also delete notes and run code, so no skill calls it directly, and one permission covers the scripts. The tool can hang on a question it asks in its window, or ignore a plain request to stop, so each call gets ten seconds and is then stopped, by force if need be, and a call that fails or times out falls back to plain files. The tool reports success even when a command failed, so each call is judged by what it actually did.

A note goes through Obsidian only into a folder Obsidian already knows, since a note put into a folder made a moment before went missing from Obsidian's view until it reloaded. A move goes through Obsidian only when Obsidian fixes links on its own, since otherwise it stops to ask. A whole folder record and day notes move as plain files: the tool moves one note at a time, and links go by name anyway.

Records are made, finished and kept current the same way everywhere. A new plan, research or idea folder claims its name, with its note, only when it's free as a folder and as a note. A finished record moves to a dated folder beside it, never into one already there, except a plan or research in an idea's folder, which stays put. A section like the standup replaces its own earlier copy in a note, every other line kept. A save links today's day note and dates the note, and a folder record lists its own files with links that survive spaces in their names. A repo's hub is found or made with its remote checked, so two repos never share one. A plan records where each spec started under the repo's own name, so `build` finds it from any worktree.

## Markdown linting

The linter fixes what it can in just the files a skill names, never the whole repo, then lists what's left for the skill to fix. A file a repo commits, in a repo with its own markdownlint setup, follows that setup, since it'll face the repo's own checks. Everything else follows the plugin's rules, which allow long lines and no title heading: files git ignores, like a repo's local notes for Claude, and a plan or research folder's files in the vault hold formats the skills read back, and wrapping their lines at 80 characters or forcing a title onto a plan's status file would break them.

Skills lint only what they write. Your notes, templates and an idea's docs in the vault are skipped by the linter itself, and skills never lint other files of yours, like your global `CLAUDE.md`, since a fix would rewrite lines you wrote. It isn't a plugin hook that lints on every edit: that would run in every repo and rewrite your Markdown to rules you never picked.

## What's left out

These scripts have no test suite of their own; a script is tried by hand in a scratch folder when it changes. `wbc`, the command that keeps a skill's place, does have one, and as it takes over a script's job, that job gets tests. A linter for every file type, beyond Markdown, is on hold until there's a design for finding which linters a repo uses. What each kind of vault note is and where it lives is the knowledge vault spec's to say.
