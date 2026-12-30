# The knowledge vault

The knowledge vault is one folder of plain Markdown notes on your machine, outside every repo, where the skills keep what they learn and look first. It holds plans, research, reviews, to-dos, ideas and a note for each day, plus a short hub for each repo, feature, topic and person you work with. It's built for Obsidian, which draws its links and lists, and it still reads fine in any editor. A guide at its root says how it works, and ends with a place for rules of your own, which every agent follows.

The plugin ships the vault's starting kit: that guide, a template for each kind of note, and the two lists a day's note and a hub show. `setup` copies the kit into a new vault. A rerun adds any kind of note the plugin has gained since, and brings the guide up to date. The templates in your vault are yours, and so is the last section of its guide, Your rules.

## Who keeps what there

`vault` is how skills and plain sessions save and look things up, and it keeps the hubs, to-dos and ideas. `plan` writes its plan folders there, all but the specs, which go on the plan's branch in the repo, and `build` works from them and moves a finished one aside. `research` keeps a bug's folder there, and an answer worth keeping as a research note. `review` keeps one file per pull request there, filed by repo, and moves it aside once the PR merges or closes, as `daily` also does when it finds one done. `daily` writes the standup and EOD into the day's note. `setup` builds the vault and writes a hub for each repo and each tool you use. The vault commands do the file work for all of them, and you read and write in it too.

## Why it exists

Most of what a session learns ends with it. Before the vault, plans, findings and reviews sat in a hidden folder inside each repo, where nothing linked a plan to the research it rested on or a review to the feature it was for, and a plan that spanned two repos had no single home. Notes kept by hand drifted. The facts agents needed most ended up pasted into `CLAUDE.md`, which loads into every session whether they matter there or not.

The vault holds knowledge, never rules. A rule has to hold whether or not a session looks anything up, so rules stay in `CLAUDE.md`. A tool's hub, for one, says how to reach the tool, while the rules for using it stay where every session loads them.

## Hubs and records

The vault keeps two kinds of note apart. A hub says what's true now about one repo, feature, topic or person. A record says what happened (a plan, a research run, a review, a day) and stops changing once its work is done. An idea, a third kind, says what might be. Each hub can have a history beside it, a fourth kind: the lines that used to be on that hub, word for word, each under the day it left. It's made the first time a line leaves, it only ever gains lines, and it says what was believed, never what's true.

A hub stays short: each claim is one line that links the record it came from, with its date, so what's true now traces back to how we know it. What happened stays in the records, and what the hub no longer says stays in its history. Keeping old lines at the foot of the hub itself was turned down, since the hub would be as long as before. Hubs don't log events. A line for each PR opened or merged repeated what your host already shows, and grew every hub without saying anything new. A claim about code names its repo, files and names, never line numbers, which drift as the code changes.

A feature is one piece of work tracked by a ticket: that ticket's parent when it has one, else the ticket itself, and its hub is named for the ticket's key and title. Work with no ticket has no feature hub, and hangs on its repos' hubs instead. A topic is a part of the system, a service, an environment or a tool. An AI tool you've run `setup` in has one too, marked as such, which says what that tool is good at. Those hubs are the list `plan` picks from. They're in the vault because it's the one place every AI tool on the machine reads, while each keeps its instructions in a file of its own. A vault may sync to a machine without that tool, so the list leaves out any that isn't installed on the one you're on. A person's hub holds only work facts drawn from records: never an opinion, anything about performance, or anything personal. Dropping person hubs was considered, since one of the maintainer's vaults held none, and turned down: they're used at work.

What a note is, where it stands and what it's about live in its properties, never in hidden comments, so lists like open reviews, a day's records or everything about a hub build themselves without anyone keeping them.

## Names and links

No two notes share a name, whatever the case, and notes link by name, never by path. A link keeps working after its note moves, whether Obsidian moved it or a plain file move did. Characters a link can't hold become spaces in a note's name. Links to PRs, tickets and threads are always full links, never a bare number.

A record that's a folder, like a plan, a bug's research or an idea, has one note named for it, and that note is what gets linked. A plan's status file repeats in every plan, so it can't be what hubs link to, and the skills read their own files in the folder by name wherever it lives, so those keep their names and formats and aren't held to the rules for notes. An idea's other files, plans and research kept there aside, are your docs about it, which no skill reformats.

## Days, to-dos and ideas

A day's note lists the records that link to it by itself, so no agent has to write in a note while you might be typing in it; agents write only the standup and EOD there. Day notes are filed by year and month, and a year's notes move aside once it's over, since one folder with a note per day grows by hundreds a year. Each keeps its full date as its name, so names stay unique and links still find a day by name.

To-dos are notes, never one list: one file is one you and an agent could both write at the same moment, and a to-do as a note sits in the graph beside what it's about. They're longer-term things and stay off the day's note and the standup, where they crowded out the day's work.

Ideas sit in folders of their own that no hub links to, so a dropped idea can go whole without leaving a hub with a broken link. A topic hub per idea was turned down: it would be left behind, empty, when its idea went. Ideas are on in a vault that has the idea template, which a new vault gets and a `setup` rerun adds. Until then, a folder of yours that happens to be called ideas is just yours.

A plan can live in an idea's folder instead of with the other plans, when you ask for it there: an idea being built in slices, a plan a slice, reads better with each plan beside the notes it came from. It's a plan like any other, linted, looked up and checked as one, and its idea counts as its hub. When it's done it stays where you put it, marked completed. A plan goes there only on your word, since every other plan being in one place is what makes the next one easy to find. Research about an idea can sit there too, as a note among the idea's docs or a folder of its own, and it's still a record: found, checked and tidied like any other.

## How fresh a note is

A lookup hands a note's claims over as leads, never facts: whatever work relies on gets checked against the code, whatever a note says. Other claims show their date, so you can judge them. Hubs get checked only by a tidy you ask for, where a claim about code holds while its files haven't changed since the hub was last checked. The `vault` spec says why lookups don't check.

## One vault, and it's required

There's one vault per machine, outside every repo. Work often spans repos, and a folder outside every repo is one a worktree session can write to directly. A vault per repo was turned down for both reasons.

The vault is required. The skills used to fall back to a folder inside each repo when no vault was set, and every skill carried a second place to write and a workaround for worktrees, for a mode the maintainer no longer used. One place means records are never split. A skill that keeps records stops without a vault and points you to `/wbc:setup`. One that writes nothing, like a question for `research` or a review of local changes, runs as before.

## What's yours and what's the plugin's

The plugin owns the layout, meaning where each kind of note lives, so skills never guess where something is and every machine starts the same way. Changing a folder in the guide moves nothing. The templates are yours to change. So is Your rules, the guide's last section: what you write there wins over what the skills say, and it's the only part of the guide an agent reads. Folders you add yourself are left alone.

The rest of the guide is the plugin's, written for you. Agents used to read the whole of it before every save or lookup, and follow whatever you'd changed anywhere in it. It was twice as long as the `vault` skill, which already said nearly all of it, so every job that touched the vault paid for the same rules twice. Now a rule written elsewhere in the guide isn't followed, so a rerun of `setup` moves it under Your rules, word for word, and until then agents are told the guide is an older one.

The starting kit uses only made-up, generic names, since the plugin is for anyone. It lints clean as written: notes are never linted once made, so a fix can't rewrite lines you wrote, and a note has to start out clean.

## Obsidian, but not only Obsidian

The vault is plain Markdown, so any editor works; Obsidian adds the graph, the backlinks and the lists that build themselves. With Obsidian's command-line tool on, new notes, moves and renames go through Obsidian where it can do them cleanly, so its own view of links stays in step. Without it, the same work happens with plain files, and links still hold because they go by name. Dropping the command-line tool was considered after its freezes took two fixes, and turned down: it hasn't been a problem since.

The folder can be one that OneDrive or iCloud syncs. Those lock a file for a moment after each write, which used to stop a command partway, so `wbc` waits a few seconds for the file before it gives up.

## What it always keeps to

- Every note an agent writes ends with a My notes section that's yours: agents never write there.
- In a note you wrote, agents add a link or a line and never delete or reword yours.
- Agents never delete a note, or a line from a hub without keeping it in that hub's history. A finished review or plan moves aside, and research that newer research replaces says so and links to it. A vault usually has no git, so Obsidian's file recovery is the only undo. An idea is the one note you might delete yourself, once you've dropped it.
- No secrets go in, ever: a token, password or key is named, with where it's kept, never its value.

## What it isn't

It isn't a code index. One that finds every caller of a name across repos is on hold, and may end up a separate tool. It doesn't hold release notes, and there's only one knowledge vault per machine.
