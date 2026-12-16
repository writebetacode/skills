# The knowledge vault

The knowledge vault is one folder of Markdown notes, built for Obsidian, where the skills keep what they learn and look first: plans, research, reviews, to-dos and ideas for every repo, and a short hub for each repo, feature, topic and person. The skills that keep records need it: `setup` builds it, and without one they stop and point you to `/wbc:setup`.

## Why

Most of what a session learns ends with it, and facts pasted into `CLAUDE.md` load into every session whether they matter there or not.

## What

One vault per machine, outside every repo, so notes link across repos and any session can write to it. The `vault` skill is the only way in, and a guide at its root says how it works.

## Behaviour

- A hub says what's true now, one per repo, feature, topic and person, short, each claim linking the record it came from with its date.
- A feature is a ticket (its parent when it has one), its hub named for the ticket's key and title. Work with no ticket hangs on its repos' hubs.
- A record says what happened (a plan, research, a review, a day), links its day and hubs, and stops changing once done.
- A person's hub holds only work facts drawn from records, never opinions, performance or anything personal.
- A to-do is its own note, open or done, kept separate from `daily`.
- An idea is a folder of its own, exploring, building or dropped; no hub links to it, so you can delete it whole.
- A day's note lists its records by itself; agents write only `daily`'s standup and EOD there.
- Every note an agent writes ends with `## My notes`, which agents never touch; in your notes they only add.
- Names are unique and links go by name, so links survive moves. A folder note, like a plan, is the one note named for its folder; the files beside it aren't notes.
- Properties carry type, status, repos, tickets, day, what it's about, and when it was created, updated and verified.
- Links to PRs, tickets and threads are full links; claims about code name repo, files and names, never lines.
- Claims reach callers as leads; anything that will change code is checked against the code. A tidy checks hubs left unverified for long and moves their verified date.
- Agents never delete a note: done reviews and finished plans move aside, replaced research links what replaced it.
- No secrets go in.
- Every kind starts from a template in the vault, copied from the plugin's presets once, then yours.
- Moves go through Obsidian's command-line tool when it's on, else plain files; folder notes and day notes always move as plain files.
- Folders you add are left alone, unless one sits where a kind the plugin gained later keeps its notes: a `setup` rerun then adds that kind, and its notes go in beside yours.
- Skills that keep records or notes (`plan`, `build` of a plan, `research`'s bug folders, `review`'s PR files, `daily`, `vault`) stop without a vault; one that writes nothing, like a research question or a local review, runs as before.

## Sketch

```text
<vault>/
  Vault guide.md
  daily/<year>/<month>/<date>.md        daily/past-years/<year>/<month>/
  templates/  bases/
  repos/  features/  topics/  people/  todos/
  plans/<name>/<name>.md                plans/completed/<date>-<name>/
  research/<name>/<name>.md
  ideas/<name>/<name>.md
  reviews/<repo>/active/<repo>-<number>.md   reviews/<repo>/merged/  reviews/<repo>/closed/
```

## Decisions

- **One vault outside every repo, its layout the plugin's and its templates yours**: Why: work spans repos, a worktree session can write there directly, and skills never guess where things live.
- **Hubs and records, with properties rather than hidden comments**: Why: what's true now stays short and traces back to how we know it, and lists like open reviews or stale hubs build themselves.
- **Unique names, links by name, and one note named for each folder record**: Why: links survive moves, and a plan's status file repeats in every plan, so it can't be what hubs link to; the skills' own files keep their names.
- **To-dos as notes, day notes that fill themselves in, filed by year and month**: Why: you and an agent never write the same file at once or while you type, and one folder would grow by hundreds a year.
- **Agents move or mark, never delete; ideas sit in folders no hub links to**: Why: a vault usually has no git, so Obsidian's recovery is the only undo, and a dropped idea can go whole without breaking a hub.
- **Lookups don't check freshness; tidy does**: Why: callers check what they rely on, and a per-lookup check cost tokens on every run.
- **Rules stay in `CLAUDE.md`, knowledge in the vault**: Why: a rule must hold whether or not a session looks anything up.
- **The vault is required, with no `.ai/` fallback**: Why: every skill carried a second place to write and its worktree workaround, for a mode you no longer use; one place means records are never split.
- **Obsidian's command-line tool first, plain files as the fallback**: Why: it keeps Obsidian's view of links in step, and the vault still works without the app.

## Out of scope

- A code index, release notes, and more than one knowledge vault per machine.
- Keeping records in a repo's `.ai/` folder, and moving them between there and the vault.

## Questions

- A rerun used to hold a new kind back when a folder of yours sat where it goes. Keep that? → No, with the request to trim rarely used `setup` steps: the clash needs a new kind and a same-named folder of yours, and your files stay where they are.

- Over 600 words before. Cut it? → Cut, with related decisions grouped, but it still runs past 600: every decision that still holds stays, as agreed with the lean-skills request.
