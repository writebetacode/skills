# The knowledge vault

The knowledge vault is one folder of Markdown notes, built for Obsidian, where the skills keep what they learn and look first. It holds your plans, research, reviews and to-dos for every repo, the ideas you might build someday, and a short note for each repo, feature, topic and person you work with. It's opt-in: `setup` builds it, and without one the skills keep their files in each repo's `.ai/` folder.

## Why

Most of what a session learns ends with it. Plans, findings and reviews sit in each repo's `.ai/`, where nothing links a plan to the research it rests on or a review to the feature it's for. Notes kept by hand drift, and the facts agents need most end up pasted into a `CLAUDE.md` that loads into every session whether they matter there or not.

## What

One vault per machine, outside every repo, so its notes link across repos and any session can write to it, a worktree's included. The `vault` skill is the only way in. Notes are plain Markdown in `voice`'s style, and each opens with a sentence or two on what it is.

## Behaviour

- A hub says what's true now. There's one per repo, feature, topic (a part of the system, a service, an environment or a tool) and person. It stays short and current, and each claim links to the record it came from, with the date.
- A feature is one piece of work tracked by a ticket: that ticket's parent when it has one, else the ticket itself. Its hub is named for the ticket's key and title, with a space in place of each character a note's name can't hold, such as `:` or `/`. Work with no ticket has no feature hub, and hangs on its repos' hubs.
- A record says what happened: a plan, a research run, a review or a day. It links to its day and the hubs it's about, and stops changing once its work is done.
- A person's hub holds only work facts drawn from records: their role and team, what they own, what they've asked for and reviewed. It never holds opinions, anything about performance, or anything personal.
- A to-do is something you want to tackle later (a longer-term task, improvement or follow-up), kept as its own small note, linked to what it's about, with a status of open or done. It stays separate from `daily`.
- An idea is something you might build someday: a note in a folder of its own, beside any docs about it, with a status of exploring, building or dropped. Like a day's note, it needn't link to a hub, and no hub's facts come from it, so no hub links to it. A to-do or record about an idea links to the idea instead, which counts as its hub. Delete an idea's folder, and the next tidy points out anything left linking to it.
- In Obsidian, a day's note lists the records that link to it by itself. Agents write only `daily`'s standup and EOD into the note.
- Every note an agent writes ends with a `## My notes` section that agents never touch. In a note you wrote, agents add a link or a line and never delete or reword yours.
- Names are unique across the vault and notes link by name, so a link still works after its note moves.
- A note that's a folder, like a plan or an idea, has one note named for it, and that's the note that gets linked. The files beside it aren't notes. A plan's or a research run's are the skills' working files, in the names and formats the skills use. An idea's are your docs about it, which no skill reformats. None of them needs a template, `## My notes`, a unique name or a link to a hub.
- Properties carry what tools need: a note's type, status, repos, tickets, day and what it's about, and when it was created, updated and last verified. A review's reviewed commit is a property too.
- Status says where a note stands: a to-do is open or done, a plan active or completed, research current or replaced, a review active, merged or closed, an idea exploring, building or dropped. A review's verdict is a line in its text, never this property.
- Links to PRs, tickets and threads are always full links, and a claim about code names the repo, files and names it came from, never line numbers.
- A claim about code holds while those files haven't changed since the note was last verified. Other claims show their date. Anything that will change code is checked whatever a note says, and every check moves the verified date forward.
- Agents never delete a note. A done review and a finished plan are moved aside, research that newer research replaced says so and links to it, and all of them stay. An idea is the one note you might delete yourself, folder and all, once you've dropped it.
- No secrets go in, ever.
- A guide at the vault's root says how the vault works, for you and for every agent: what each kind of note is for and where it lives, its properties, how notes are named and linked, and their style. `vault` reads it before each save or lookup and follows it, and you edit it like any note. Where each kind lives is the one part that's the plugin's: changing that in the guide moves nothing.
- Every kind of note starts from a template in the vault. The plugin's presets are copied in once, and after that they're yours to change.
- With Obsidian's command-line tool on, moves and renames go through it, so links in other notes are fixed too. Without it, or when the destination folder isn't in Obsidian's index yet (such as a `merged/` folder just created on disk), the same work is done with plain files so Obsidian's file watcher indexes the folder and note together instead of detaching the note until reload. A note that's a folder, like a plan or an idea, always moves and renames as one, as plain files, since the tool moves one note at a time, and links to it still hold because they go by name. Day notes filed into their year and month folders move as plain files too: there may be years of them, and links to a day go by its name.
- Ideas are on in a vault that has the idea template, which a new vault gets and a rerun of `setup` adds. Until then, an `ideas/` folder of yours is yours like any other.
- Folders you add yourself are left alone.

## Sketch

```text
<vault>/
  Vault guide.md                             how this vault works
  daily/<year>/<month>/<date>.md             one note per day, named for its date
  daily/past-years/<year>/<month>/           a year's notes, once it's over
  templates/                                 a template per kind of note
  bases/                                     the lists a day's note and a hub show
  repos/<repo>.md                            hubs
  features/<key> <title>.md                  its ticket's key and title
  topics/<topic>.md
  people/<name>.md
  todos/<title>.md
  plans/<name>/<name>.md                     beside request.md, status.md, specs/, tickets/, tasks/, research/
  plans/completed/<date>-<name>/
  research/<name>/<name>.md
  ideas/<name>/<name>.md                     beside any docs about it
  reviews/<repo>/active/<repo>-<number>.md
  reviews/<repo>/merged/
  reviews/<repo>/closed/
```

## Decisions

- **One vault for all your repos, outside them**: Why: a plan or a bug often spans repos, and a folder outside every repo is one a worktree session can write to directly. Not a vault per repo.
- **The plugin owns the layout, and the templates are yours**: Why: skills never have to guess where something lives, and every new machine starts the same way.
- **Hubs and records**: Why: what's true now stays short and current, and every fact in it traces back to how we know it. History belongs in records.
- **To-dos as notes, never one list**: Why: one file is a note an agent and you could both write at the same moment, and a to-do as a note shows up in the graph next to what it's about.
- **A day's note fills itself in**: Why: an agent never writes in a note while you're typing in it.
- **Day notes by year and month, past years in a folder of their own**: Why: one folder of a note per day grows by hundreds a year, and you'd rather not scroll past them. Each keeps its full date as its name, since names must stay unique and links find a day by its name.
- **Unique names, links by name**: Why: a file moved on disk doesn't get its links rewritten, so only a unique name keeps working either way.
- **A plan, research run or idea that's a folder gets one note named for it**: Why: a plan's status file repeats in every plan, so it can't be what hubs link to, and two ideas' docs can share a name, so to-dos and records link to the note named for the idea. Not renaming the skills' own files: `plan` and `build` read them by name wherever the folder lives.
- **Properties, not hidden comments**: Why: a list of open reviews or stale hubs builds itself, without anyone keeping one.
- **Agents move or mark, never delete**: Why: a vault usually isn't a git repo, so Obsidian's file recovery is the only undo.
- **Ideas in folders of their own, with no hub linking to them**: Why: an idea may be dropped and deleted whole, and with no hub linking to it, no hub is left with a broken link when it goes. Not a topic hub per idea: it would be left behind, empty, when its idea goes.
- **Rules stay in `CLAUDE.md`, knowledge goes in the vault**: Why: a rule must hold whether or not a session looks anything up.
- **The command-line tool first, plain files as the fallback**: Why: it keeps Obsidian's own view of links and properties in step, and the vault still works without the app.

## Out of scope

- A code vault that indexes every repo's code. It may be a separate tool, and would join through `vault`.
- Release notes, which are left to your own skills in a folder of their own.
- More than one knowledge vault on a machine.

## Questions

- This spec runs over 600 words. Cut it? → No, as for the review, daily and plan specs: every line is a behaviour or a Decision made on purpose.
