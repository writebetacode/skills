---
name: vault
description: Save to your knowledge vault and look things up there: something worth keeping a session worked out (a cause, a decision, how something works), a to-do, what's known about a repo, feature, topic or person, or a record another skill wrote. `tidy` checks the whole vault. Use unasked whenever something worth keeping comes up.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

`${CLAUDE_PLUGIN_ROOT}/bin/vault-root.sh` prints the vault. Exit 1 → no vault: link nothing, since a skill's records stay where `record-dir.sh` put them; a plain "save this" → suggest `/wbc:setup`; stop. Exit 2 → say the vault can't be reached, in the script's words; stop, writing nowhere else: records split across two places get lost.

Read `<vault>/Vault guide.md` first and follow it, since the user may have changed it: what each kind of note is for, its properties, names and links, style. Where each kind lives is the scripts': a guide that says otherwise moves nothing.

Always:

- Worth keeping means later work would rest on it: a cause, a decision, how something works. Never a fact read straight off one file. Save it unasked: nothing is ever deleted, so an unwanted save costs one note. What the user asks you to save is worth keeping.
- Never delete or reword the user's words, and never write under `## My notes`.
- A secret: its name and where it's kept, never its value.
- A person's hub holds only work facts drawn from records: never an opinion, anything about performance, or anything personal.
- A PR, ticket or thread is a full link. A claim about code names its repo, files and names, never line numbers.

Look up what's known about a repo, feature, topic, tool, person or ticket → [lookup.md](lookup.md).

Save, for now: a new note → `${CLAUDE_PLUGIN_ROOT}/bin/vault-note.sh new <kind> <name>`, then its text above `## My notes`. Exit 3 → it printed the note already holding that name: the same thing → update that note; else another name.

Changing a note that exists: `vault-note.sh add`, `set` or `push`, one line or property a call; a new name → `vault-note.sh rename`, which fixes every link to it. Anything else → Edit, never Write: read the note right before, and when it changed in between, read it again and redo.
