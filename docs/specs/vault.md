# Vault

`vault` is how every skill, and any session, saves to your knowledge vault and looks things up in it. It puts each note where its kind lives, links it to its day and the hubs it's about, and keeps those hubs current. `/wbc:vault tidy` looks the whole vault over when you ask.

## Why

Without one way in, each skill would carry its own copy of the vault's rules, and the copies would drift; a plain session would have no way to keep what it just worked out.

## What

Claude starts it on its own, in any session. Other skills hand it what to keep, records they wrote included, and you can ask directly: "save this in the vault", "add a to-do", "save this as an idea". `setup` turns the vault on.

## Behaviour

- Anything worth keeping that a session researched, decided or learned is saved without asking.
- A save puts the note where its kind lives, from that kind's template, under a name nothing else has, and links it to its day (made from the daily template when missing) and its hubs.
- Each hub whose facts the note changes gets the new claim, linking the note with its date. A missing hub is made from its template, after looking for the same thing under another name.
- A skill that writes its own record, like a plan or a review, asks the vault's shared script where it goes, then hands it to `vault` to link.
- A lookup gives the hubs and records for the names asked about, hubs first, as leads: the caller checks the code for anything it relies on.
- A skill that already has `vault` loaded follows it again without loading it a second time.
- Each save checks its links resolve and the note links to a hub, an idea aside.
- Several sessions can save at once without undoing each other.
- To-dos: "add a to-do" makes one for a longer-term item, "what to-dos do I have" lists them, "that's done" closes one.
- Ideas: "save this as an idea" makes one in a folder of its own, in your words, starting as exploring; asked, it marks one building or dropped, or lists them. Every day worked on an idea shows on that day's note. It never deletes one, and no hub links to one.
- `/wbc:vault tidy`, only when asked, finds broken links, orphan notes, duplicate hubs, tags spelled two ways and stale hubs; it fixes agents' notes and asks before touching yours.
- With no vault, it says one is needed and points you to `/wbc:setup`. A vault that can't be reached stops the save, saying so.

## Decisions

- **One skill every save goes through, and Claude can start it**: Why: no other skill carries the vault's rules, it stands in for rules you'd write in `CLAUDE.md`, and since only `vault` and its scripts know which store holds what, another kind of vault can join later.
- **Saving needs no go; worth keeping means later work would rest on it**: Why: agents never delete a note or touch your words, so an unwanted save costs one note, and one-line facts would hide the notes that matter.
- **Lookups hand over leads, and `vault` loads once a run**: Why: callers already check the code they rely on, and each freshness check and each reload of the same instructions cost tokens for nothing.
- **An idea changes no hub, and each day worked on it links from the idea's note**: Why: it says what might be, so you can delete it whole, and its docs aren't notes, so only its note can link the day.
- **Tidy only on request**: Why: it reads the whole vault and can change many notes.
- **No vault, or one that can't be reached, stops a save**: Why: the vault is the only place records live, so a save written anywhere else would be lost from view.

## Out of scope

- Answering questions from the vault, which is `research`'s; any vault but the knowledge vault.
- Checking whether a hub's claims are still fresh.

## Questions

- Over 600 words before. Cut it? → Cut, with related decisions grouped, but it still runs past 600: every decision that still holds stays, as agreed with the lean-skills request.
