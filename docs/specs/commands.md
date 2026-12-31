# Shared commands

The shared commands are the parts of `wbc` that more than one skill uses, for answers and jobs that must come out the same every time. They tell a skill facts about a repo, start a branch or a worktree and clean up after a merge, find, make, move and check notes in your knowledge vault, and lint the Markdown the skills write. Each one gives one answer or does one job for whichever skill asks. They're for the skills and whoever maintains them; you'd rarely run one yourself.

## Why commands and not skill text

Skills that work out the same answer their own way drift apart. One finds a repo's specs in one folder while another starts a second folder beside it. With one command per answer, every skill agrees, and a fix lands everywhere at once.

Mechanical steps written out as prose also cost words every time a skill loads, and the model still carries them out a little differently each run. A command costs nothing until it runs, and does the same thing every time. So a rule every skill needs lives in one place: a command when it's mechanical, and words in the skills only where judgment is needed, like what's worth keeping or what a finding means. A step that's partly judgment splits, the command doing the mechanical part and the model the rest.

Markdown was the plainest case. This repo lints its own Markdown on every edit, but outside it nothing linted the specs, changelogs and plan files the skills wrote, so linting became something every skill does the same way to what it writes.

The vault's starting kit sits outside every skill: `setup` copies it into a new vault, and the vault commands fall back to it.

## What every command keeps to

- It gives the same answer on macOS and Linux, and whatever settings of your own git, the hosts' tools or your shell go by. One that only changes how things look to you, like colors, a diff tool of your own or leaving new files out of a status, changes no answer: with new files left out, a clean-up could delete one. One that says what you want done or keeps you safe, like signing your commits or having git refuse bare repos, still holds. Accents in commit messages come out whole, read or written, whatever encoding yours is set to.
- A branch's name means that branch, never a tag of the same name or a stray local branch called `origin/main`, and a fetch brings the remote's even in a clone set up to fetch another one. Each once hid new commits from a release. Your own files with Windows line endings read like any other.
- A file or folder goes by its own name, whatever is in it: an accent, a quote, a comma, brackets. Git puts quotes round some, and read with those on, one matched nothing: a clean-up could delete a branch still needed.
- It gives one answer or does one job. What it won't do, it says why and what to do, in words you can be shown.
- Where you'd act differently on them, it tells apart nothing being set from something set but broken: no vault from a vault it can't reach, or no remote from a host it can't recognize.
- A skill can only name a command that exists, with options it takes.
- One that work tends to end on, like a merge or a save to the vault, also says how a report to you reads, for the reason the `voice` spec gives. It says so apart from its answer, so whatever reads the answer gets nothing extra. `build`'s stop for you to look the work over says it among its own steps.

## Repo facts

These answer what every skill asks about a repo: where its main checkout is, which repos it's related to, what its default branch is, where its specs live, and what it's called in the vault.

A worktree, even one already removed, maps to the main checkout it came from, since that's where the repo's local notes for Claude live, which `setup` writes and every worktree session loads. A repo's related repos are read in one place from the lines `setup` writes, so every skill that follows a change into other repos follows it into the same ones. An example of them in a code block isn't one. The default branch is read fresh from the remote each time, since a repo that was pushed rather than cloned has no local record of it. With the remote out of reach it's the one git last saw there. It falls back to local branches only when there's no remote at all, since falling back when the remote is broken would hide that it's broken.

Spec folders are found from the Markdown the repo tracks, most specs first, wherever they sit. Repos keep specs in many places, the folder with the most specs is the one the team uses, and a folder git ignores is never the repo's. A repo with none gets the folder a new spec would start in, for `plan`, or nothing, for a skill that only reads specs: `review`, once handed a folder that wasn't there, reported it missing. A repo's name in the vault comes from the hub whose remote matches it, so every checkout of one repo lands on the same hub whatever its folder is called.

A branch's ticket is read by one rule all the skills share. A repo's host name resolves an SSH alias to the real host, and the related repo whose remote matches a URL is found the same way repo names are matched, so an SSH and an HTTPS address for one repo agree.

## Branches and worktrees

A new branch always starts from the remote's default branch, fetched first, even when the caller names the default, so new work never starts on a stale local copy, as tasks once did. A caller can stack it on another branch instead. A name already taken, here or on the remote, stops it. The new branch doesn't track the branch it started from, so a plain push or pull never lands there by accident. Two sessions fetching at the same moment can trip each other, so a fetch that fails gets one more try.

A branch for a small request is made in the checkout you're in, and uncommitted changes come along. Ones that clash stay where they are, never stashed or thrown away. Each of a plan's branches gets a worktree of its own, for the reasons the `wbc` spec gives, so uncommitted work in your checkout stays there and you're told it did. Each worktree gets the same files copied in and the same install run, and one that's gone is made again when its PR's turn comes to be opened or landed. A branch renamed later, as when its ticket is filed, has its worktree renamed with it, so the two never disagree.

Cleaning up after a merge is shared too. It deletes a local branch only once its work is in the default branch, squashed or not and changed since or not, and says why it kept each branch it kept. The `pr` spec says why it works that way. The branch work is merged into is never one of those, nor the repo's default branch: each holds its own work, so asked whether that's merged it always says yes, and a clean-up could delete `main` that way. With no remote and a default branch of an unusual name, git can't tell which that is, so there only the branch merged into is sure to stay. A worktree `wbc` made for a merged branch goes with it, once nothing in it is uncommitted, and never by force. One you or your agent made stays, wherever it sits, and keeps its branch: `wbc` goes by its own record of what it made, and for one older than that record by the plan that names its branch. Going by the folder alone would delete one you made there, ignored files and all. One halfway through a rebase stays too, and nothing merges into or out of it till that's over, since what it has committed is on no branch yet. When a worktree's folder is gone, git's record of it goes only if its branch is the one being worked on: another's may be on a disk that isn't plugged in.

A throwaway copy of a checkout, for a proof or a test run, is made the same way by every skill: detached, under the temp folder, and carrying the checkout's uncommitted and new files when asked, without touching them. Another repo or worktree inside yours stays out: copied, its git still led back to the original. Only a copy it made can be removed through it, from any folder, since a skill's shell often sits outside the repo by then, or from its repo once another checkout was copied over it. A finished PR review is filed the same way whichever skill files it: its copy of the code removed, never by force, its file moved under merged or closed, and linked to the day. Touching a repo as well as the vault, it isn't a vault command, so it asks first.

## The vault

These are how skills make, move, rename and mark notes, and how they find and check them. They know where your vault is from the vault section of your global instructions, where each skill keeps its records, and what each file in the vault is: a note, a record's working file, an idea's doc or a template. That last answer comes from one place, so finding, checking and linting agree on what counts as a note.

A plan or research kept in an idea's folder is told from the idea's docs by its own note, which says what it is from the moment it's made. Taken for docs, those records were never linted or found, and a check called them hubless without reading them, so now it says when a file isn't a note. For the same reason, neither can be started in a folder of an idea's that's already there: it holds your docs, and they'd turn into the record's working files.

A new note starts from your vault's template for its kind, else the plugin's, and a name another note already has is refused, pointing to that note instead. So is a plan, research or idea named with a date first, since archiving puts one there and a lookup takes it off again. A rename fixes every link to the note. Moving or renaming a plan, a research run or an idea takes its whole folder along. Changes go one line or one property at a time, and never under a note's My notes section. Two sessions changing the same note at once both land. A line on a hub is the one thing not changed this way: it goes through a save, which the `vault` spec describes, so that nothing leaves a hub unrecorded.

Finding notes puts hubs first, then ranks by how closely each matches: its name or other names, then what it's about, then its text, newest first. A plan or research folder counts its files' text as its own, and text matches are capped so a common word can't bury the rest. Checking reads links the way Obsidian does, and adds Obsidian's own view when its command-line tool is on.

With a vault set, the vault commands change nothing outside it, even through a path that climbs out of it. `setup` lets them run without asking, and that limit is what keeps the permission from reaching any other file. It's also why they share one name: the permission covers that name and nothing else `wbc` does.

Obsidian's command-line tool is reached only through these commands, which run only the few of its own that the vault needs. The tool can also delete notes and run code, so no skill calls it directly. It can hang on a question it asks in its window, or ignore a plain request to stop, so each call gets ten seconds and is then stopped, by force if need be, and a call that fails or times out falls back to plain files. The tool reports success even when it failed, so each call is judged by what it actually did.

A note goes through Obsidian only into a folder Obsidian already knows, since a note put into a folder made a moment before went missing from Obsidian's view until it reloaded. A move goes through Obsidian only when Obsidian fixes links on its own, since otherwise it stops to ask. A whole folder record and day notes move as plain files: the tool moves one note at a time, and links go by name anyway.

A finished record moves to a dated folder beside it, never into one already there, except a plan or research in an idea's folder, which stays put. A section like the standup replaces its own earlier copy in a note, every other line kept. A folder record lists its own files with links that survive spaces in their names. A repo's hub is found or made with its remote checked, so two repos never share one: two that would both get the hub of one name stop the save until you've named one of them. Reviews go by the hub's name too, and a second repo of a name puts its owner's before it, unless it has some under the plain name already.

## Markdown linting

The linter fixes what it can in just the files a skill names, never the whole repo, then lists what's left for the skill to fix. A file a repo commits, in a repo with its own markdownlint setup, follows that setup, since it'll face the repo's own checks. Everything else follows the plugin's rules, which allow long lines and no title heading: files git ignores, like a repo's local notes for Claude, and a plan or research folder's files in the vault hold formats the skills read back, and wrapping their lines at 80 characters or forcing a title onto a plan's status file would break them.

Skills lint only what they write. Your notes, templates and an idea's docs in the vault are skipped by the linter itself, and skills never lint other files of yours, like your global instructions, since a fix would rewrite lines you wrote. It isn't a plugin hook that lints on every edit: that would run in every repo and rewrite your Markdown to rules you never picked.

## What's left out

A linter for every file type, beyond Markdown, is on hold until there's a design for finding which linters a repo uses. What each kind of vault note is and where it lives is the knowledge vault spec's to say.
