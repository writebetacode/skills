# Vault

`vault` is how every skill, and any session, saves to your knowledge vault and looks things up in it. It puts each note where its kind lives, links it to its day and the hubs it's about, and keeps those hubs current. `/wbc:vault tidy` looks the whole vault over when you ask.

## Why

Without one way in, each skill would carry its own copy of the vault's rules, and the copies would drift; a plain session would have no way to keep what it just worked out.

## What

Claude starts it on its own, in any session. Other skills hand it what to keep, records they wrote included, and you can ask directly: "save this in the vault", "add a to-do", "save this as an idea". `setup` turns the vault on.

## Decisions

- **One skill every save goes through, and Claude can start it**: Why: no other skill carries the vault's rules, and it stands in for rules you'd write in `CLAUDE.md`.
- **Saving needs no go; worth keeping means later work would rest on it**: Why: agents never delete a note or touch your words, so an unwanted save costs one note, and one-line facts would hide the notes that matter.
- **Lookups hand over leads, and `vault` loads once a run**: Why: callers already check the code they rely on, and each reload of the same instructions costs tokens for nothing.
- **An idea changes no hub**: Why: it says what might be, so you can delete it whole.
- **Tidy only on request**: Why: it reads the whole vault and can change many notes.
- **No vault, or one that can't be reached, stops a save**: Why: a save written anywhere else would be lost from view.

## Acceptance criteria

- A save puts the note where its kind lives, from its template, under a unique name, linked to its day and hubs; each hub it changes gets the claim with a link and date.
- A lookup gives the hubs and records for the names asked about, hubs first.
- Each save checks its links resolve and the note links to a hub, an idea aside.
- "Add a to-do", "what to-dos do I have" and "that's done" make, list and close to-dos; "save this as an idea" makes one in a folder of its own, in your words.
- Tidy finds broken links, orphans, duplicate hubs, tags spelled two ways and stale hubs, and asks before touching your notes.
- With no vault it points you to `/wbc:setup`.

## Out of scope

- Answering questions from the vault, which is `research`'s; any vault but the knowledge vault.
- Checking whether a hub's claims are still fresh.
