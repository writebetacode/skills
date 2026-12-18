---
name: vault
description: Save to your knowledge vault and look things up there: something worth keeping a session worked out (a cause, a decision, how something works), a to-do, an idea, what's known about a repo, feature, topic or person, or a record another skill wrote. `tidy` checks it all. Use unasked whenever something worth keeping comes up.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

After a compaction, read again each file your current step names before going on: only this file comes back by itself.

`${CLAUDE_PLUGIN_ROOT}/bin/vault-root.sh` prints the vault. Exit 1 → suggest `/wbc:setup`; exit 2 → say why, in its words. Either → stop, writing nowhere else.

Read and follow `<vault>/Vault guide.md` first; only where notes live is the scripts' call.

Always:

- Worth keeping: what later work would rest on, never a fact read off one file; and whatever the user asks to keep.
- Never delete a note, write under `## My notes`, or delete or reword the user's words: a line of theirs a newer fact overturns stays, the correction below it.
- A secret: its name and where it's kept, never its value. A person's hub: work facts drawn from records, never an opinion, performance or anything personal.
- Change a note through `${CLAUDE_PLUGIN_ROOT}/bin/vault-note.sh` `add`, `set`, `push` or `rename`, else Edit, never Write. Text a script writes goes in a quoted heredoc, never in double quotes, where the shell runs backticks and `$( )`:

  ```sh
  ${CLAUDE_PLUGIN_ROOT}/bin/vault-note.sh add <hub> Now "$(cat <<'EOF'
  - <claim>, [[<record>]], <date>
  EOF
  )"
  ```

Look up: `${CLAUDE_PLUGIN_ROOT}/bin/vault-find.sh <name>…` for each thing asked about; read its hubs, then the records they link that bear on it. Reply with each note's path, gist and date, hubs first: leads, not facts; called from another skill's step, then in the same turn make that skill's next tool call, never a closing line. Never check freshness or move `verified`.

Save → [save.md](save.md); a to-do or idea → [todos-ideas.md](todos-ideas.md); `tidy`, only when the user asks → [tidy.md](tidy.md).
