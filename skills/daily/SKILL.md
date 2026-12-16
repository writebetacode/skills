---
name: daily
description: Start your day with a standup (yesterday, today, blockers) built from what's waiting on you across GitHub, GitLab, Jira and connected tools like Slack, or end it with an EOD (done, still to do, blockers), in the terminal or your notes. `standup`, or `eod` with an optional day.
disable-model-invocation: true
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

`standup`, or no argument → read [standup.md](standup.md), which also uses `threads` and `comments` from review's [../review/github.md](../review/github.md) or [../review/gitlab.md](../review/gitlab.md). `eod`, optionally a day → read [eod.md](eod.md), for that day (today if none; local time). Anything else → name the two commands; stop.

Sources: `## Daily` in the loaded `~/.claude/CLAUDE.md`, a line each:

- `Notes:` a file path (`{date}` → YYYY-MM-DD) and an optional heading; used only with no vault.
- `GitHub`, `GitLab: <host>`, `Jira` → [sources.md](sources.md).
- Anything else (`Slack: <tool>, <channels>`) → the connected tool it names.

No section → GitHub and Jira if their login check in sources.md passes, and each GitLab host `glab auth status --all` shows logged in; end the reply suggesting `/wbc:setup`.

With a vault: a `## Vault` section in the loaded `~/.claude/CLAUDE.md`.

Read only: change nothing but the day's note, where day notes sit, and review files whose PR merged or closed, filed away (with a vault, saved through `vault`); never review, post, reply, merge or move a ticket: acting is for the skill each Today item names, each review in a session of its own. A source you can't reach → `Not checked: <source>: <why>` in the reply; carry on.

## Notes

The day's note, where `Standup` or `EOD` goes. Keep the rest of it byte-for-byte: it's the user's.

With a vault: `${CLAUDE_PLUGIN_ROOT}/bin/vault-note.sh days`, which files day notes in year and month folders (one it leaves where it is → say so, in its words), then `vault-note.sh path <YYYY-MM-DD>`; exit 1 → `vault-note.sh new day <YYYY-MM-DD>`, which makes it from the vault's daily template; exit 2 from either → say so, in its words, and write no note, the `Notes:` file included. A path outside the vault's `daily/` is another note with that name → say so and write no note: `new day` would refuse the name too. `Standup` or `EOD` goes in the note's `## Standup` or `## EOD` section (if missing, add it just above `## My notes`, or at the end if there is no `## My notes`): each of its three sections, one level below, replaces the one with its title there, up to the next heading at its level or above, else goes at that section's end; other lines there stay. Write only those two: in Obsidian the template lists the day's records by itself.

No vault: the `Notes:` file (no such line → write none), created if missing; the Notes heading in it, added at the end if missing. `Standup` or `EOD`: a section with that title, one level below that heading (no heading → `##`), its three sections one level below the title. One already there → replace it, up to the next heading at its level or above; else add it at the end of the heading's section (no heading → of the file).
