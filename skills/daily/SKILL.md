---
name: daily
description: Start your day with a standup (yesterday, today, blockers) of what's waiting on you across GitHub, GitLab, Jira and tools like Slack, or end it with an EOD (done, still to do, blockers), in your vault's day note. `standup`, or `eod` with an optional day.
disable-model-invocation: true
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

After a compaction, read again each file your current step names before going on: only this file comes back by itself.

`standup` or no argument → read `${CLAUDE_SKILL_DIR}/standup.md`; `eod [day]` (default today; days in local time) → `${CLAUDE_SKILL_DIR}/eod.md`; else name the two commands; stop. Format exactly as the file shows, but leave out an empty `####` group, heading and all; an empty `###` section says `- None`. `${CLAUDE_PLUGIN_ROOT}/bin/wbc vault root` exit 1 → its words, saying `daily` needs a vault; stop.

Groups, where the format shows them: `#### For others`, work for someone else (reviews, reviewed PRs with new pushes, replies owed but those on their own PRs), then `#### Mine`, their own (their PRs, Dependabot's or Renovate's they merged, tickets, work with no PR or ticket).

Nesting, one level deep, each sub-bullet `[<title>](<url>): <a few words>` with no command: a ticket of theirs heads its item, with each of their PRs on it beneath, never an item of its own; any other PR heads its own item. A reply owed on their PR goes beneath that PR's item, its ticket's when one heads it.

Sources, both only reading:

- `${CLAUDE_PLUGIN_ROOT}/bin/wbc day inbox`: what waits on them on every host and tracker, already grouped, ordered and nested so, each item with its links and command.
- `${CLAUDE_PLUGIN_ROOT}/bin/wbc day activity <YYYY-MM-DD>`: what they did there that day, nested so too.

Keep each printed item, its links, order and command. What they print under `# Read these yourself` → the connected tool each line names. A chat source (Slack) is also searched for each Today item's PR or ticket URL: each thread found goes beneath that item, after its PRs, `[<channel> thread](<link>)`, linked at its first message (a reply's link names it as `thread_ts`); one that's also a reply owed goes only there, keeping its `(since …)`. Said in the reply: each line under `# Not checked` or a source of yours that failed, as `Not checked: <source>: <why>`; what may hold more; a last line about `/wbc:setup`, `wbc day sessions`'s too.

Change nothing but day notes and done reviews' filing; never review, post, reply, merge or move a ticket: each Today item's skill does, each review in a session of its own. Never read or add a chat reaction. Remote: only those two, `${CLAUDE_PLUGIN_ROOT}/bin/wbc pr threads <PR's URL>` and a chat source's searches.

## Notes

The day's note: the path `${CLAUDE_PLUGIN_ROOT}/bin/wbc vault new day <YYYY-MM-DD>` prints, made when it wasn't there. Exit 1 → its words; write no note. Then `${CLAUDE_PLUGIN_ROOT}/bin/wbc vault put <that path> Standup|EOD`, its `###` sections in a quoted heredoc: each replaces its namesake there, the rest of the note, the user's, untouched.
