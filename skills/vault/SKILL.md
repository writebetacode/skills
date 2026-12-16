---
name: vault
description: Save to your knowledge vault and look things up there: something worth keeping a session worked out (a cause, a decision, how something works), a to-do, an idea, what's known about a repo, feature, topic or person, or a record another skill wrote. `tidy` checks it all. Use unasked whenever something worth keeping comes up.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

`${CLAUDE_PLUGIN_ROOT}/bin/vault-root.sh` prints the vault. Exit 1 → no vault: link nothing, since a skill's records stay where `record-dir.sh` put them; a plain "save this" → suggest `/wbc:setup`; a to-do or a tidy → say it needs a vault, suggesting `/wbc:setup`; stop. Exit 2 → say the vault can't be reached, in the script's words; stop, writing nowhere else: records split across two places get lost.

Read `<vault>/Vault guide.md` first and follow it, since the user may have changed it: what each kind of note is for, its properties, names and links, style. Where each kind lives is the scripts': a guide that says otherwise moves nothing.

Always:

- Worth keeping means later work would rest on it: a cause, a decision, how something works. Never a fact read straight off one file. Save it unasked: an unwanted save costs one note, since agents never delete a note. What the user asks you to save is worth keeping.
- Never delete or reword the user's words, and never write under `## My notes`.
- A secret: its name and where it's kept, never its value.
- A person's hub holds only work facts drawn from records: never an opinion, anything about performance, or anything personal.
- A PR, ticket or thread is a full link. A claim about code names its repo, files and names, never line numbers.
- Text a script writes (a claim, a ticket's or to-do's title, a link to a hub) goes in a quoted heredoc, never inside double quotes, where the shell would run its backticks and `$( )`:

  ```sh
  ${CLAUDE_PLUGIN_ROOT}/bin/vault-note.sh add <note> Now "$(cat <<'EOF'
  - <claim>, [[<record>]], <date>
  EOF
  )"
  ```

Look up what's known about a repo, feature, topic, tool, person, ticket or idea → [lookup.md](lookup.md).

Save, whether a skill hands over a record or something worth keeping comes up → [save.md](save.md), with [hubs.md](hubs.md) for its hubs.

A to-do or an idea: adding, closing, listing; saving, revising, building, dropping → [todos-ideas.md](todos-ideas.md).

`tidy`, only when the user asks for one, never unasked, since it reads the whole vault and can change many notes → [tidy.md](tidy.md).

Changing a note that exists: `${CLAUDE_PLUGIN_ROOT}/bin/vault-note.sh add`, `set` or `push`, one line or property a call; a new name → `vault-note.sh rename`, which fixes every link to it. Anything else → Edit, never Write: read the note right before, and when it changed in between, read it again and redo.
