# Knowledge graph

This is where the wbc skills are headed. A vault becomes the one place they keep what they learn and the first place they look, so each session builds on the last, and you can open the graph and see how your work fits together. The first vault is a knowledge vault of Markdown notes, built for Obsidian, and `wbc:vault` is the skill every agent saves and looks things up through. This is the north star, not a spec. It says where we're going, and the specs say what's built so far. To carry on with it, start at [Picking it up](#picking-it-up).

Last changed 2026-12-02, at wbc 0.15.0.

## Why

Most of what a session learns ends with it. A research answer is a chat reply. Findings, plans and reviews sit in `.ai/` inside each repo, one repo at a time, and nothing links a plan to the research it rests on or a review to the feature it's for. Merged reviews get deleted.

The notes you keep by hand drift. A note per repo starts as a link and a line and stays that way. A running to-do list changes only when you ask. A summary you asked for before a review ends up buried in that day's note, where the next review can't find it.

The facts agents need most end up pasted into `~/.claude/CLAUDE.md`. It loads into every session whether a fact matters there or not, and only you keep it current.

Skills can't see across repos or time either. `review` doesn't know what `research` found last month, and `plan` doesn't know about a decision made in a review thread.

Obsidian already gives you the rest: links, backlinks, properties, a graph view and Bases. The skills just need to write into it with links, and read from it.

## Where we're going

A week with the vault in place:

1. Monday you ask why checkout times out under load. `research` finds the cause, writes it up as a research note, and links it to the `checkout` topic note, the `api` repo note and today, so it shows up in today's daily note.
2. Wednesday a teammate opens a fix. `review` finds the research note through the topic, holds the fix to the cause it names, and links the review to both.
3. When the fix merges, the review moves to `merged/`. The topic note now says the timeout is fixed and links the PR.
4. A month later you ask what happened with checkout timeouts. `research` starts from the vault's notes, which point it straight at the PR, the code and the logs that mattered. It checks those along with everything else it can reach, and answers from all of it.

In Obsidian you see the same story as a graph: repos, features and topics in the middle, and around them the plans, research, reviews and days that made them what they are.

## Principles

- The plugin stays generic. Everything about one person's tools, repos and vault is learned by `setup` on their machine and kept in that machine's `CLAUDE.md` and vault, never built into a skill.
- The plugin owns the layout. Every vault `setup` builds has the same folders, so skills never have to guess where something lives. Templates start as the plugin's presets, and once they're in your vault, they're yours to change.
- The vault is opt-in. `setup` turns it on. With no vault set, every skill works as it does today and keeps its files in `.ai/`.
- One vault holds the work for all your repos. Plans, research and reviews live there instead of in each repo, so they can link across repos.
- Agents write to the graph freely, through `wbc:vault`. Anything worth keeping that a skill researched, decided or learned goes into the vault without asking, and every save goes through that one skill, so the vault's rules live in one place.
- Your words stay yours. Agents add to notes you wrote (a link, a line under a heading) but never delete or reword them. Every note an agent writes ends with a `## My notes` section that agents never touch. Porting an old vault carries your words over exactly as you wrote them.
- Everything reads well to people and to agents. Notes are plain Markdown in the `voice` skill's style, and each opens with a sentence or two on what it is. Properties carry what tools need, so the text never has to.
- The vault comes first, but it never limits where a skill looks. Before reading code or calling tools, a skill checks what the vault already knows, so it knows where to look and what was already decided. Then it looks at everything else it can reach too, and when fresh evidence and a note disagree, the evidence wins and the note gets corrected.
- Each fact lives in one note, and the rest link to it. A daily note lists the research instead of copying it.
- Nothing gets lost. Notes are moved or marked, never deleted: reviews go to `merged/`, finished plans to `completed/`, and research that something newer replaced says so and links to it. A vault usually isn't a git repo, so Obsidian's file recovery is the only undo.
- Rules and settings stay where they load. What every session needs (the vault's path, rules that must always hold, related repos, which debug tools a repo uses, `daily`'s sources) stays in `CLAUDE.md` files, with a pointer line for each hub a session should know about. Knowledge, including how to use your tools, goes in the vault.
- No secrets, ever. The vault syncs to your other devices, and anything in it can end up in a future prompt.

## The vault skill

`wbc:vault` is the hub every save and lookup goes through, and any agent can start it, in any session. Other skills hand it what to keep, or ask it where a record goes when they'll keep editing it (a review file), and it places the note, links it to its hubs and its day, and updates the hubs. When you say "save this in the vault" or "add a to-do", it's the skill that does it. A question like "what do we know about X" goes to `research`, which asks `wbc:vault` before anything else.

Several sessions can save at once, so `wbc:vault` never writes back a whole note it read earlier. It reads the note right before writing and changes only its own part, like adding a line or setting a property. If the note changed in between, it reads it again and redoes the edit, so one session's save never undoes another's.

Tidying is `/wbc:vault tidy`, and it runs only when you ask.

Its description loads into every session. That's worth it, since it's how every agent saves, and it replaces rules you'd otherwise write by hand in `CLAUDE.md`.

With no vault set, it puts records in `.ai/` as skills do today, without hubs or links, and a plain "save this" suggests `/wbc:setup`.

### Kinds of vault

The vault can grow into more than one kind of store, and `wbc:vault` is the way into each. The knowledge vault, Markdown notes built for Obsidian, comes first, and the rest of this doc is about it. A code vault could come later: an index of every repo's code, built with something like tree-sitter, so `review` and `research` can find every caller of a name across repos without searching each one. Its design is its own piece of work. For now the one rule is that a new kind joins through `wbc:vault` and gets listed in the `## Vault` section, so no other skill needs to know which kind holds what.

There's one knowledge vault per machine, so every save knows where it goes, and any other vault you keep stays untouched by agents. If someone needs several later (work and side projects on one laptop, say), the `## Vault` section can map folders to vaults, and only `wbc:vault` changes.

## The knowledge vault

### Two kinds of note

Hubs say what's true now. There's one per thing you work with: a repo, a feature (usually an epic or a ticket), a topic (a part of the system, a service, an environment or a tool) or a person. A hub is short and kept current, and each claim in it links to the record it came from, with the date. A person's hub holds only work facts drawn from the records: their role and team, what they own, and what they've asked for and reviewed. It never holds opinions, anything about performance, or anything personal.

Records say what happened: a plan, a research run, a review or a day. Each one is dated, links to its day and the hubs it's about, and stops changing once its work is done.

A day's note is the one record agents don't write into, apart from `daily`'s standup and EOD. Since every record links to its day, the daily template lists everything that links to that day (a Bases view), so the note fills itself in without being edited, and an agent never writes in a note while you're typing in it.

To-dos work the same way. Each one is its own small note, linked to the hub it's about, and its `status` property says whether it's open or done. The daily template lists the open ones in a Bases view, and you mark one done by changing its status right in that list. No single to-do file exists for an agent and you to write to at the same moment, and every to-do shows up in the graph next to what it's about.

When a record changes what's true, the skill that wrote it updates the hub in the same step. That keeps hubs current without a separate job, and every fact in a hub can be traced back to how we know it.

### Layout

Every vault `setup` builds has this layout. It's a first draft, to be tuned along with the preset templates when the groundwork is built. Skills leave alone any folders you add yourself.

```text
<vault>/
  Vault guide.md                         how this vault works, for you and every agent
  daily/                                 one note per day, from the daily template
  templates/                             a template per kind of note
  bases/                                 the lists a day's note and each hub show
  repos/<repo>.md                        hubs
  features/<key> <title>.md
  topics/<topic>.md
  people/<name>.md
  todos/<title>.md                       one note per to-do
  plans/<name>/                          overview, specs, tickets, tasks, research
  plans/<name>/<name>.md                 the folder's own note, which hubs link to
  plans/completed/<date>-<name>/
  research/<name>/
  research/<name>/<name>.md              the same, for a research run
  reviews/<repo>/active/<repo>-<number>.md
  reviews/<repo>/merged/<repo>-<number>.md
  reviews/<repo>/closed/<repo>-<number>.md
```

Plans and research aren't split by repo, since one plan or one bug often spans several. Their properties name the repos they touch, and the repo hubs link back. Reviews are split by repo, since each belongs to exactly one.

### Conventions

- Names are unique across the vault, so a link finds its note wherever it moves. Skills link by name, never by path: `[[api-590]]` still works once that review moves to `merged/`. A move through Obsidian's CLI fixes links in other notes too, but a file moved on disk doesn't, so unique names keep links working either way.
- Properties are a small fixed set that the guide defines: `type`, `status`, `repos`, `tickets`, `created`, `updated`, and `verified` for when a claim was last checked against the code or a tool. Bases can then list open reviews, active plans or stale hubs without anyone keeping a list.
- Tags stay few, since properties already say what kind a note is, and each has one spelling, so the graph doesn't split.
- Links to the outside world (PRs, tickets, threads) are full Markdown links, never a bare `!590`.
- Notes follow the plugin's style, which the guide records and the templates show. Skills don't run their Markdown linter's fixes on vault notes, since a fix can rewrite lines you wrote.
- State a tool needs goes in properties, not in hidden comments: a review's reviewed commit becomes a property.
- A claim about code names the repo, files and names it came from, never line numbers, which drift as the code changes.

### How fresh a note is

A claim about code holds while the files it came from haven't changed since the note's `verified` date. A quick look at the git history shows that without reading the code. Other claims, like how a tool behaves, show their date so the reader can judge. Anything that will change code gets checked no matter what, and every check moves the note's `verified` date forward.

This is how skills judge a hub they read for context, like `review` reading a feature hub. `research` always checks for itself.

### The guide and the CLAUDE.md section

The guide is a note at the vault's root, and it's the one place the vault's rules live: the layout, the properties, how names and links work, the style, which template each kind of note starts from, and where agents write freely. You read and edit it in Obsidian like any other note. `setup` writes it from the plugin's preset and your answers.

`setup` also writes a short `## Vault` section into `~/.claude/CLAUDE.md`. It lists each vault, its kind and where it is, plus the few rules every session needs: look in the vault first, save what's worth keeping through `wbc:vault`, and never touch `## My notes`. That's how a plain session, and not only a skill, knows the vault is there. The guide's details are for `wbc:vault` to read, so a session doesn't load them until it saves or looks something up.

### Obsidian and its CLI

`setup` asks whether you use Obsidian, and if you do, whether `wbc:vault` should use Obsidian's command-line tool. If you say yes, it helps you turn the CLI on in Obsidian's settings and checks that it answers. The `## Vault` section records both answers, so every session knows it's working with an Obsidian vault and whether the CLI is there.

With the CLI on, `wbc:vault` uses it for anything that needs Obsidian's view of the vault, and reads and writes a note's text as plain files. These are the commands as of Obsidian 1.12, when the CLI arrived:

- moving and renaming notes (`move`, `rename`), which fixes links in other notes
- the links the tidy pass checks (`backlinks`, `unresolved`, `orphans`, `deadends`)
- properties (`property:read`, `property:set`)
- the lists Bases shows (`base:query`)
- new notes from templates (`create` with `template=`)

The CLI needs the Obsidian app running, and the first command opens it if it isn't. Without Obsidian or the CLI, `wbc:vault` does all of this with plain files. The CLI path gets built and tested first, and plain files stay the fallback.

### Tools and how agents reach them

Each tool you work with (logs, traces, databases, chat, trackers, workflow engines, API catalogs) gets a hub that says how agents reach it: which CLI, MCP server, API or helper script, how to log in and what to do when a login expires, which secrets it needs (by name and where they're kept, never the value), what it holds and how to query it well, and a quick read-only check that access works. A good tool section in `CLAUDE.md` already has that shape. In a hub, `wbc:vault` can keep it current and the graph can link it.

A tool's rules stay in `CLAUDE.md`, since they must hold whether or not a session looks anything up: what never to write, run or post. Each tool also gets one line there pointing to its hub, so a session knows to look before it reaches for the tool.

`setup` builds these with you. It asks which tools you use, finds the best way in for each (what's installed, connected or set in your environment), checks it with a read-only call, and writes the hub and the `CLAUDE.md` lines. When `CLAUDE.md` already has tool sections, it offers to move each one's facts into a hub, one section at a time, and leaves its rules where they are.

### Templates

Every kind of note starts from a template in the vault's `templates/` folder. The plugin ships a preset for each kind, and `setup` copies them in once. From then on they're yours: change them in Obsidian, and skills use your version. A rerun adds a preset only for a kind of note that has no template yet, and never overwrites one. The guide records which template each kind of note uses.

Every new vault starts from the same presets, so a new machine or a new person gets the same layout and the same starting templates.

## How each skill uses it

Every skill saves and looks things up through `wbc:vault`. This is what each one brings to it and takes from it.

`setup` builds the vault in a folder you choose, from the plugin's preset layout and templates, or ports an existing vault into a new one, as [Moving in](#moving-in) describes. It asks whether you use Obsidian and its CLI, as [Obsidian and its CLI](#obsidian-and-its-cli) describes. It writes the guide and the `## Vault` section, adds a hub for each repo it links, and gives Claude Code access to the vault so writes don't prompt every time. It walks you through your tools and writes a hub for each, as [Tools and how agents reach them](#tools-and-how-agents-reach-them) describes. It offers to move each repo's `.ai/` plans, research and reviews into the vault. A rerun checks that the vault still matches the layout and the guide, adds new repos, and leaves your templates alone.

`daily` makes a missing day's note from the daily template. Its standup reads the open to-dos into Today and finds review files in each repo's `active/` folder. Its EOD works from the day's list of records and saves each new to-do as its own note.

`research` asks the vault before anything else, about the hubs and records for the names in the question, and uses what it finds to know where to look: the files, tools and threads earlier work pointed to, and what was already decided. That never narrows the search. It still looks at everything it can reach (code, docs, tools, the web), and answers from all of it. Every answer worth keeping becomes a research note, linked to its hubs and its day, and the hubs get what's now known. A bug's findings go in its research folder, as they do today.

`plan` starts from the hubs for the repos, features and topics a request touches, and from the plans and research already linked there. It writes the plan folder in the vault, linked to its feature, its repos and the research it rests on. It keeps the request agreed through `same-page` in the plan, so the why survives. `build` still commits specs into each repo, since they're the team's record: teammates, their agents and CI read them there, and `review` holds PRs to them. The plan keeps each spec as it was approved, as its record of what was agreed, and links to the repo's copy, which is the one that stays current.

`build` reads the plan from the vault. As PRs open and merge, it updates the plan's status and the feature hub (what shipped, in which PR). When the plan is done, it moves it to `plans/completed/`.

`review` writes its file to `reviews/<repo>/active/` and links it to the feature hub, the plan and any research it relied on. Before reviewing, it reads the feature hub, so the "what is this trying to do" summary you'd otherwise ask for is already there. When the PR merges or closes, the file moves to `merged/` or `closed/`, and the feature hub gets a line saying what merged.

`ticket` adds each ticket it files or links to its feature hub. Viewing a ticket writes nothing.

`release` doesn't write to the vault for now. Release notes mean different things to different people (a repo's version, or what's going out to production next week), so they're left to your own skills, in a folder of their own.

`same-page` and `voice` don't write notes, but everything that goes into the vault passes through `voice`, and every agreed request is kept in the note of the work it started.

`branch`, `commit` and `pr` don't write to the vault, since `build` and `review` record what they produce. `prompt-writer` doesn't use the vault.

Skills outside this plugin that write to the vault follow the same guide.

## Keeping it healthy

Each save checks that its links resolve and that a new note links to at least one hub, so nothing starts out orphaned.

When you run `/wbc:vault tidy`, it looks over the whole vault: broken links, orphans, two hubs for the same thing, tags spelled two ways, and hubs whose `verified` date is old or whose claims a newer record contradicts. It fixes notes agents wrote and asks before touching yours. Hubs stay short, and history belongs in records.

## Moving in

A vault you already use gets ported into a new one in the plugin's layout. The old vault stays exactly as it was, so nothing is lost and you can compare the two. An agent places each old note where it thinks it belongs: day notes go into the daily folders unchanged, and a note about a repo, feature, topic, tool or person becomes that hub, with your text carried over word for word under `## My notes`. A list of to-dos becomes one to-do note per item, in your words, with any sub-items in its body. A folder your own skills write to, like their release notes, comes over as it is and stays theirs. When it can't tell where a note belongs, it asks you directly. `setup` shows the whole mapping before it writes anything, and you can change any of it.

Turning the vault on also moves each repo's `.ai/` plans, research and reviews into it, once, with `setup` showing every move first. Reviews land in `active/`, `merged/` or `closed/` by their PR's state. After that, skills write only to the vault. Turning it off moves work in progress back to each repo's `.ai/` (open plans, and reviews still in `active/`), so nothing in flight gets stranded where skills no longer look. Finished records, hubs and to-dos stay in the vault, and new files go to `.ai/`.

`wbc:vault` decides where a skill's files go, the vault or `.ai/`, so no other skill carries that rule. The vault sits outside every repo, which also ends the worktree workaround: once `setup` has given Claude Code access to the vault, a worktree session can write to it directly.

## Suggested order

Each piece is its own plan, and each pickup checks that this order still makes sense. Pieces 1 to 8 are built, so the code vault is what's left.

1. Groundwork: tune the preset layout and templates. `wbc:vault` saves, places and links notes, choosing the vault or `.ai/`. `setup` asks about Obsidian and its CLI, builds the vault, writes the guide and the `## Vault` section, and gives Claude Code access. A new `vault` spec says how it works.
2. Porting an existing vault into a new one.
3. Reviews in the vault, in `active/`, `merged/` and `closed/`, with `daily` reading them there.
4. Plans and research in the vault, with hubs and links, and the move off `.ai/`.
5. The vault first: `research`, `plan` and `review` read hubs before the repo.
6. `daily`: notes from templates, to-dos as notes, and the day's list of records.
7. `/wbc:vault tidy`.
8. Tool hubs: `setup`'s walk through your tools, and moving tool facts out of `CLAUDE.md`.
9. A code vault, once its own design is agreed.

## Picking it up

1. Read this doc, then `docs/proposed-improvements.md` and the specs for the skills involved. The specs say what's built, and this says where it's headed.
2. Check what's changed since this doc's date: the changelog since its wbc version, and any decision since then that overtakes something here.
3. Measure the gap: for each skill under [How each skill uses it](#how-each-skill-uses-it), what it does today against what this says, and the same for the vault itself (is there a guide, a `## Vault` section, hubs?). Write it as a short table.
4. Take the first piece in the order that isn't built. Settle any questions it raises with the user, one at a time, then plan it with `/wbc:plan`.
5. When the direction changes, change this doc in the same PR, with its new date and version.
