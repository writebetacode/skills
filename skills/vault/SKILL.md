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

Save, whether a skill hands over a record or something worth keeping comes up → [save.md](save.md).

To-dos, each its own note, for longer-term things to tackle later (separate from `daily`):

- "Add a to-do" → `${CLAUDE_PLUGIN_ROOT}/bin/vault-find.sh --type todo --status open`: one that says the same → report that existing one and stop. Else today's day note, as in save.md step 1, then `${CLAUDE_PLUGIN_ROOT}/bin/vault-note.sh new todo <title>`, which starts it `open`; exit 3 → the note it printed, when that's an open to-do saying the same, else another title. Then `vault-note.sh push <it> about [[<hub>]]`, the hub of what it's about, found or made per [hubs.md](hubs.md) (a repo's hub: `repos`), and `push <it> day [[<today>]]`. The title and the hub's link each go in a quoted heredoc, as above. Its body, with Edit, above `## My notes`: the to-do in the user's words, then any sub-items as a list, in theirs too. Then `${CLAUDE_PLUGIN_ROOT}/bin/vault-check.sh <note>`, as in save.md step 6.
- "That's done", or a to-do named as done → today's day note, as in save.md step 1, then `vault-note.sh set <it> status done`, `set <it> updated <today>`, `push <it> day [[<today>]]`. Not clear which → `vault-find.sh --type todo --status open <words>`; several fit → ask which, via `same-page`.
- "What to-dos do I have" → `vault-find.sh --type todo --status open` (or the `--status` they ask for).

Ideas, each a folder of its own. An idea says what might be, so no hub links to it, changes for it or is made for it:

- "Save this as an idea" → `${CLAUDE_PLUGIN_ROOT}/bin/vault-find.sh --type idea <words>`: one that says the same → report that existing one and stop. Else today's day note, as in save.md step 1, then `${CLAUDE_PLUGIN_ROOT}/bin/vault-note.sh new idea <name>`, `<name>` 2–4 kebab-case words for it, which starts it `exploring`; exit 3 → another name; refused, since this vault has no idea kind yet → say so, in its words, suggesting `/wbc:setup`, and save no idea. Its body, with Edit, above `## Files`: the idea in the user's words. Then `push <it> day [[<today>]]`, and `push <it> repos [[<repo>]]` for a repo it's for whose hub is there. Docs they ask to keep with it → files in its folder, each linked under `## Files` as a relative Markdown link (not a wikilink): two ideas' docs can share a name, so a wikilink may resolve to the wrong one. Then `${CLAUDE_PLUGIN_ROOT}/bin/vault-check.sh <it>`, as in save.md step 6.
- Adding, revising or reorganizing an existing idea's note or docs → keep `## Files` on `<idea>.md` in sync (relative Markdown links), today's day note as in save.md step 1, `vault-note.sh set <it> updated <today>`, `push <it> day` with `[[<today>]]` in a quoted heredoc, and `${CLAUDE_PLUGIN_ROOT}/bin/vault-check.sh <it>` as in save.md step 6, so every day worked on an idea appears under that day's Records.
- "Start building recipe-app" or "drop recipe-app" → today's day note, as in save.md step 1, then `vault-note.sh set <it> status building` or `dropped`, `set <it> updated <today>`, `push <it> day [[<today>]]`. Not clear which → `vault-find.sh --type idea <words>`; several fit → ask which, via `same-page`.
- "What ideas do I have" → `vault-find.sh --type idea`, with `--status` when they ask for one; each with its status.
- Asked to delete one → delete nothing: say deleting it is theirs to do, folder and all, and that a tidy then points out anything still linking to it.

`tidy`, only when the user asks for one, never unasked, since it reads the whole vault and can change many notes → [tidy.md](tidy.md).

Changing a note that exists: `${CLAUDE_PLUGIN_ROOT}/bin/vault-note.sh add`, `set` or `push`, one line or property a call; a new name → `vault-note.sh rename`, which fixes every link to it. Anything else → Edit, never Write: read the note right before, and when it changed in between, read it again and redo.
