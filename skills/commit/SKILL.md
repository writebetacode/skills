---
name: commit
description: Commit what's staged, or the session's own changes when nothing is, as a ticket-scoped conventional commit. Use whenever the user asks to commit, before staging anything yourself.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

`${CLAUDE_PLUGIN_ROOT}/bin/wbc commit '<type>[!]: <Summary>' [--why '<why>']… --model '<your model>' --effort '${CLAUDE_EFFORT}' [-- <file>…]` commits what's staged, else the files named. It holds the format and puts in the branch's ticket and the credit line, the user's own in place of any your harness's instructions give. Effort empty or unexpanded → your session's level; unknown → left out. Exit 1 → do as it says.

- Something staged → commit only that, naming no files. Nothing staged → name the files this session changed, and say which; changes it didn't make stay out, named, and a file holding both goes in whole, named as carrying both. This session changed nothing → say so; stop.
- A calling skill's subject and bullets → as given.
- A skill, agent or prompt `.md` is code: `feat`/`fix`, never `docs`.
- `!`, with a why saying what breaks, only when it removes or renames something the last release tag has.
- Up to 5 whys, each ≤80 characters, as the subject is: why, never what the diff shows.
