---
name: daily
description: Start your day with a standup (yesterday, today, blockers) of what's waiting on you across GitHub, GitLab, Jira and tools like Slack, or end it with an EOD (done, still to do, blockers), in your vault's day note. `standup`, or `eod` with an optional day.
disable-model-invocation: true
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

After a compaction, read again each file your current step names before going on: only this file comes back by itself.

`standup` or no argument → read `${CLAUDE_SKILL_DIR}/standup.md`; `eod [day]` (default today; days in local time) → `${CLAUDE_SKILL_DIR}/eod.md`; else name the two commands; stop. Format exactly as the file shows, an empty section `- None`. `${CLAUDE_PLUGIN_ROOT}/bin/vault-root.sh` exit 1 → say `daily` needs a vault, suggesting `/wbc:setup`; stop.

Groups, where the format shows them: `#### For others`, work for someone else (reviews, reviewed PRs with new pushes, replies owed but those on their own PRs), then `#### Mine`, their own (update PRs, their PRs, tickets, work with no PR or ticket).

Nesting, one level deep, each sub-bullet `[<title>](<url>): <a few words>` with no command: a ticket of theirs heads its item, with each of their PRs whose ticket it is beneath, never an item of its own; any other PR heads its own item. A reply owed on their PR goes beneath that PR's item, its ticket's when one heads it. A PR's ticket: the first of the candidates `pr-state.sh`'s `ticket=` (GitHub) or `pr-ticket.sh` (GitLab) prints that's one of their listed tickets, by URL or key.

Sources: each line of `## Daily` in the loaded `~/.claude/CLAUDE.md`: `GitHub` → [github.md](github.md), `GitLab: <host>` → [gitlab.md](gitlab.md), `Jira` → [jira.md](jira.md), else the connected tool it names. A chat source (Slack) is also searched for each Today item's PR or ticket URL: each thread found goes beneath that item, after its PRs, `[<channel> thread](<link>)`, linked at its first message (a reply's link names it as `thread_ts`); one that's also a reply owed goes only there, keeping its `(since …)`. No section → GitHub, Jira and each GitLab host `glab auth status --all` shows, where logged in; end the reply suggesting `/wbc:setup`.

Remote commands: only those files', review's `threads` and `comments` ([../review/github.md](../review/github.md), [../review/gitlab.md](../review/gitlab.md)) and a chat source's searches, adding no flag but `--repo` on `gh pr` and `glab mr` (GitLab: `https://<host>/<path>`), `{owner}`/`{repo}` filled in. A list at its limit may hold more: say so.

Change nothing but day notes and done reviews' filing; never review, post, reply, merge or move a ticket: each Today item's skill does, each review in a session of its own. Never read or add a chat reaction: those are the user's own marks. A source unreachable or refused → `Not checked: <source>: <why>` in the reply; carry on.

## Notes

The day's note: the path `${CLAUDE_PLUGIN_ROOT}/bin/vault-note.sh new day <YYYY-MM-DD>` prints (exit 3: it existed), passing on its stderr. Exit 2, or a path outside the vault's `daily/` (another note's) → say so; write no note. Then `${CLAUDE_PLUGIN_ROOT}/bin/vault-note.sh put <that path> Standup|EOD`, its `###` sections in a quoted heredoc: each replaces its namesake there, the rest of the note, the user's, untouched.
