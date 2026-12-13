# Vault

`vault` is how every skill, and any session, saves to your knowledge vault and looks things up in it. It puts each note where its kind lives, links it to its day and the hubs it's about, and keeps those hubs current. `/wbc:vault tidy` looks the whole vault over when you ask.

## Why

Without one way in, each skill would carry its own copy of the vault's rules, and the copies would drift. And a plain session, with no skill running, would have no way to keep what it just worked out.

## What

Claude starts it on its own, in any session. Other skills hand it what to keep, a record they wrote themselves included, like a review file. You can ask it directly too: "save this in the vault", "add a to-do", "save this as an idea". A question like "what do we know about checkout timeouts" goes to `research`, which asks `vault` before anything else. `setup` turns the vault on.

## Behaviour

- Anything worth keeping that a session researched, decided or learned is saved without asking.
- A save puts the note where its kind lives, starts it from that kind's template, gives it a name nothing else in the vault has, and links it to its day and its hubs. A day with no note yet gets one from the daily template.
- Each hub whose facts the note changes is updated in the same save, the new claim linking to the note with its date.
- A hub that's missing is made from its template. Before making one, it looks for the same thing under another name, so one thing doesn't get two hubs. A new repo hub sets its `origin` property only when the repo has an `origin` remote.
- A skill that keeps writing its own record, like a plan or a review, asks the vault's shared script where it goes, writes it, and hands it to `vault` to be linked.
- A lookup gives the hubs and records for the names asked about, hubs first, each with how fresh it is. In a local-only repo with no `origin` remote, freshness checks run against the local default branch without fetching, and an unborn repo with no commits yet is treated as a lead to check.
- Each save checks that its links resolve and that the note links to at least one hub, an idea aside.
- Several sessions can save at once, and one save never undoes another's.
- "Add a to-do" makes a to-do note for a longer-term item to tackle later, "what to-dos do I have" lists them, and "that's done" marks one done.
- "Save this as an idea" makes an idea in a folder of its own, in your words, starting as exploring. Asked, it marks one building or dropped, or lists your ideas and where each stands. It never deletes one: that's yours to do. In a vault without the idea kind yet, it saves no idea and says a rerun of `setup` adds it.
- Adding, revising or reorganizing an existing idea's note or docs keeps `## Files` on the idea's note in sync, creates today's day note if needed, updates `updated` to today, links today on `day`, and checks the idea note's links, so every day worked on an idea appears under `## Records` on that day's note.
- An idea changes no hub's facts, so no hub links to it. A to-do or record about an idea links to the idea, which counts as its hub.
- `/wbc:vault tidy` runs only when you ask. It finds broken links, notes with no links in or out, two hubs for the same thing, tags spelled two ways, and hubs that are stale or that a newer record contradicts. It fixes notes agents wrote and asks before touching yours. It never hangs an idea on a hub, and asks before making a hub for a link that leads nowhere, since it may be left by an idea you deleted.
- With no vault set, it links nothing, and answers a plain "save this" by suggesting `/wbc:setup`.
- A vault that's set but can't be reached stops the save, and it says so.

## Decisions

- **One skill every save goes through**: Why: no other skill carries the vault's rules, and a skill outside this plugin can follow the same guide.
- **Claude can start it, so its description loads into every session**: Why: it's how every agent saves, and it replaces rules you'd otherwise write by hand in `CLAUDE.md`. Not user-only, like `setup`.
- **Saving needs no go**: Why: agents never delete a note and your words are never touched, so a save you don't want costs one note to remove. Asking each time would leave most of what's learned to end with the session.
- **An idea changes no hub**: Why: it says what might be, not what's true, and with no hub linking to it, you can delete it whole. A tidy then points out any to-do or record still linking to it.
- **Editing an idea's docs links that day on the idea note**: Why: an idea's supporting docs aren't vault notes, so only the parent idea note links into a day's note; updating `updated`, `day` and `## Files` on every edit ensures every day you work on an idea shows up under that day's Records.
- **Tidy only on request**: Why: it reads the whole vault and can change many notes at once.
- **Only `vault` and its shared scripts know which store holds what**: Why: another kind of vault, like a code index, can join later without any other skill changing.
- **An unreachable vault stops a save**: Why: falling back to `.ai/` unseen would split your records across two places.
- **Worth keeping means later work would rest on it**: a cause, a decision, how something works. Not a fact read straight off one file. Why: a vault full of one-line facts hides the notes that matter.

## Out of scope

- Answering questions from the vault, which is `research`'s.
- Any vault but the knowledge vault.

## Questions

- This spec runs over 600 words. Cut it? → No, as for the review, daily and plan specs: every line is a behaviour or a Decision made on purpose.
