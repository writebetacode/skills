# The knowledge vault

The knowledge vault is one folder of Markdown notes, built for Obsidian, where the skills keep what they learn and look first: plans, research, reviews, to-dos and ideas for every repo, and a short hub for each repo, feature, topic and person. The skills that keep records need it: `setup` builds it, and without one they stop and point you to `/wbc:setup`.

## Why

Most of what a session learns ends with it, and facts pasted into `CLAUDE.md` load into every session whether they matter there or not.

## What

One vault per machine, outside every repo, so notes link across repos and any session can write to it. The `vault` skill is the only way in, and a guide at its root says how it works: hubs say what's true now, records say what happened, to-dos and ideas sit apart, and a day's note lists its records by itself.

## Decisions

- **One vault outside every repo, its layout the plugin's and its templates yours**: Why: work spans repos, a worktree session can write there directly, and skills never guess where things live.
- **Hubs and records, with properties rather than hidden comments**: Why: what's true now stays short and traces back to how we know it, and lists like open reviews or stale hubs build themselves.
- **Hubs carry what's true now, not a log**: Why: a line per PR opened or merged repeated what your host already shows and grew every hub without saying anything new.
- **Unique names, links by name, and one note named for each folder record**: Why: links survive moves, and a plan's status file repeats in every plan, so it can't be what hubs link to.
- **To-dos as notes, day notes that fill themselves in, filed by year and month**: Why: you and an agent never write the same file at once, and one folder would grow by hundreds a year.
- **Agents move or mark, never delete; ideas sit in folders no hub links to**: Why: a vault usually has no git, so Obsidian's recovery is the only undo, and a dropped idea can go whole.
- **Lookups don't check freshness; tidy does**: Why: callers check what they rely on, and a per-lookup check cost tokens on every run.
- **Rules stay in `CLAUDE.md`, knowledge in the vault**: Why: a rule must hold whether or not a session looks anything up.
- **The vault is required, with no `.ai/` fallback**: Why: one place means records are never split.

## Acceptance criteria

- Every note an agent writes ends with `## My notes`, which agents never touch.
- A person's hub holds only work facts drawn from records, never opinions, performance or anything personal; no secrets go in anywhere.
- Each hub claim links the record it came from, with its date; claims about code name repo, files and names, never lines.
- Done reviews and finished plans move aside, and no agent deletes a note.
- Every kind starts from a template in the vault, copied from the plugin's presets once, then yours.
- A skill that keeps records stops without a vault, pointing to `/wbc:setup`; one that writes nothing runs as before.

## Out of scope

- A code index, release notes, and more than one knowledge vault per machine.
- Keeping records in a repo's `.ai/` folder.
- A hub line for each PR opened or merged.
