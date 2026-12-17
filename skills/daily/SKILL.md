---
name: daily
description: Start your day with a standup (yesterday, today, blockers) built from what's waiting on you across GitHub, GitLab, Jira and connected tools like Slack, or end it with an EOD (done, still to do, blockers), in your vault's day note. `standup`, or `eod` with an optional day.
disable-model-invocation: true
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

After a compaction, read again each file your current step names before going on: only this file comes back by itself.

`standup`, or no argument → read [standup.md](standup.md), which also uses `threads` and `comments` from review's [../review/github.md](../review/github.md) or [../review/gitlab.md](../review/gitlab.md). `eod`, optionally a day → read [eod.md](eod.md), for that day (today if none; local time). Anything else → name the two commands; stop.

Sources: `## Daily` in the loaded `~/.claude/CLAUDE.md`, a line each:

- `GitHub` → [github.md](github.md); `GitLab: <host>` → [gitlab.md](gitlab.md); `Jira` → [jira.md](jira.md). Read only the files these name, plus what Update PRs below needs.
- Anything else (`Slack: <tool>, <channels>`) → the connected tool it names.

No section → GitHub and Jira if the `login` row in github.md or jira.md passes, and each GitLab host `glab auth status --all` shows logged in; end the reply suggesting `/wbc:setup`.

Remote commands only from those files' tables and `threads` and `comments` in review's github.md or gitlab.md; never add a flag not shown. Each names its PR's repo: `{owner}`/`{repo}` filled in, `--repo` on `gh pr` and `glab mr` commands (GitHub: `<owner/name>`; GitLab: its `https://<host>/<path>` URL). `<day>`: YYYY-MM-DD, local time. A list as long as its limit may hold more: say so in the reply.

Update PRs, per active repo: host from `${CLAUDE_PLUGIN_ROOT}/bin/host.sh` there (a worktree session's own repo: from the worktree, since Claude Code blocks commands run in its main checkout; exit 2, no `origin` → skip silently; exit 1 → `Not checked: <repo>: <why>`, never ask); `<owner/name>` from its `origin`; its `update PRs` row from that host's file, read for this alone when `## Daily` doesn't name the host. One refused → `Not checked`.

The vault: `${CLAUDE_PLUGIN_ROOT}/bin/vault-root.sh`; exit 1 → say `daily` needs one, suggesting `/wbc:setup`; stop.

Read only: change nothing but the day's note, where day notes sit, and review files whose PR merged or closed, filed away (saved through `vault`); never review, post, reply, merge or move a ticket: acting is for the skill each Today item names, each review in a session of its own. A source you can't reach → `Not checked: <source>: <why>` in the reply; carry on.

## Notes

The day's note, where `Standup` or `EOD` goes. Keep the rest of it byte-for-byte: it's the user's.

`${CLAUDE_PLUGIN_ROOT}/bin/vault-note.sh days`, which files day notes in year and month folders (one it leaves where it is → say so, in its words), then `vault-note.sh path <YYYY-MM-DD>`; exit 1 → `vault-note.sh new day <YYYY-MM-DD>`, which makes it from the vault's daily template; exit 2 from either → say so, in its words, and write no note. A path outside the vault's `daily/` is another note with that name → say so and write no note: `new day` would refuse the name too. `Standup` or `EOD` goes in the note's `## Standup` or `## EOD` section (if missing, add it just above `## My notes`, or at the end if there is no `## My notes`): each of its three sections, one level below, replaces the one with its title there, up to the next heading at its level or above, else goes at that section's end; other lines there stay. Write only those two: in Obsidian the template lists the day's records by itself.
