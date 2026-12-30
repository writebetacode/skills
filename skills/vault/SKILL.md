---
name: vault
description: Save to your knowledge vault and look things up there: something worth keeping a session worked out (a cause, a decision, how something works), a to-do, an idea, what's known about a repo, feature, topic or person, or a record another skill wrote. `tidy` checks it all. Use unasked whenever something worth keeping comes up.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

After a compaction, read again each file your current step names before going on: only this file comes back by itself.

`wbc`, here and in this skill's other files: `${CLAUDE_PLUGIN_ROOT}/bin/wbc`. `wbc vault root` prints the vault, then any rules of the user's own from its guide, which win over these, but for where notes live, `wbc`'s call. Exit 1 → called by a skill with none set, that skill goes on without it; else say why, in its words; stop, writing nowhere else.

Always:

- Worth keeping: what later work would rest on, never a fact read off one file; and whatever the user asks to keep.
- Never delete a note, write under `## My notes`, or delete or reword the user's words: a line of theirs a newer fact overturns stays, the correction on a line of its own.
- A secret: its name and where it's kept, never its value. A person's hub: work facts drawn from records, never an opinion, performance or anything personal.
- A hub's lines change only through the save below. Else change a note through `wbc vault set`, `push`, `add` or `rename`, else Edit, never Write.

A to-do or an idea, to add, change or list → [todos-ideas.md](todos-ideas.md). `tidy`, only when the user asks → [tidy.md](tidy.md).

## Look up

`wbc vault find <name>…` for each thing asked about; read its hubs, then the records they link that bear on it. What a hub used to say: `--type history <hub>`. Reply with each note's path, gist and date, hubs first: leads, not facts. Never check freshness or move `verified`.

## Save

One call files it all: the day, properties, links, hubs, history and checks. Yours: which facts, on which hub, in what words, and which line each overturns.

```sh
wbc vault save --repo <a checkout's path> - <<'EOF'
## <hub>
- <what's true now, in one line; its link and date are put in>
~ <how a line there opens> => <that line, corrected>
> <how a line there opens> => <event | done | how the newer line that replaces it opens>

## <new hub> (<feature | topic | person>): <what it is, in a sentence>
- <…>
EOF
```

- Record: a plan, research or review a skill wrote, its folder or note named first: `save <it> --repo <path> --ticket <full link> --about <hub, idea or record>`, each option repeatable, or left out; no `-` when it changes no hub. Its status changed → `--status <it>`; a finished plan → `--finished`, which archives it; it replaces an earlier one → `--replaces <that>`. Not yet a note → `wbc vault new <kind> <name>` first. Anything else worth keeping has no record: its facts, on their hubs, are the save.
- `--repo`: the checkout of each repo it touches, `.` for this one: its hub is found or made, and goes by the repo's name.
- Hubs: `wbc vault find <name>`, then read the one found, so a line this overturns is corrected, not contradicted. A feature's is for its ticket's parent when it has one, else the ticket (none → no feature hub), named for that one's key and title; unknown → `ticket` skill, view.
- Facts: only what changes what a hub says, a claim about code naming its repo, files and names, never line numbers; each on the hub it's about; never an event (a PR opened or merged, a release: git and the host keep those) but what's true since.
- `~` and `>` keep the old line in the hub's history. `>`: `event` for a line that only says something happened, `done` for a finished plan's; any other leaves only for a newer line on that hub that makes it untrue or says it all.

Do all its reply asks before you reply, condensing a hub included, asking only where it says to.
