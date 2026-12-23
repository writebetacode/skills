---
name: ticket
description: GitHub or GitLab issues and Jira work items. Use when asked to file, open, log or write up a bug, feature or task as a ticket, issue or work item; to find tickets; or to view, edit, comment on, assign, link, close or reopen one, or change or delete your comment there.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

After a compaction, read again each file your current step names before going on: only this file comes back by itself.

GitHub, GitLab and Jira alike, only through `${CLAUDE_PLUGIN_ROOT}/bin/wbc`, below `wbc`, never a tracker's own tool: no command for it → say so; stop.

- `wbc ticket view <key | link> [--comments]`
- `wbc ticket find ['<words>'] [--state open|closed|all] [--mine | --assignee <login>] [--label <label>] [--parent <key | link>] [--type <Jira type>] [--status '<Jira status>']`: ≤20, a line each, or `none`. In Jira, `--assignee` takes an email or a name.

A key (`#42`, `acme/web#42`, `ABC-123`) or link says where it is. `find` and `create` take `--in <github | gitlab | jira | owner/repo or its link | Jira project>` whenever the user names one ("a GitHub issue" does); else leave it out, and the branch's ticket says. Exit 4 → as it says; exit 1 or 2 → its words, and a project, type or status it rejects → ask, offering those it lists, never a guess.

Any write → [write.md](write.md) and [templates.md](templates.md) first.
