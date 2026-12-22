---
name: ticket
description: GitHub or GitLab issues and Jira work items. Use when asked to file, open, log or write up a bug, feature or task as a ticket, issue or work item; to find tickets; or to view, edit, comment on, assign, link, close or reopen one.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

After a compaction, read again each file your current step names before going on: only this file comes back by itself.

GitHub, GitLab and Jira alike, only through `${CLAUDE_PLUGIN_ROOT}/bin/wbc ticket …`:

- `wbc ticket view <key | link> [--comments]`
- `wbc ticket find ['<words>'] [--state open|closed|all] [--mine] [--label <label>] [--type <Jira type>]`: ≤20, a line each, or `none`.

A key (`#42`, `acme/web#42`, `ABC-123`) or link says where it is. `find` and `create` need `--in <github | gitlab | jira | owner/repo or its link | Jira project>` whenever the user names one ("a GitHub issue" → `--in github`); named none → leave it out, and the branch's ticket says. Exit 4 → as it says; exit 1 or 2 → its words, and a project, type or status it rejects → ask, offering those it lists, never a guess.

Any write → [write.md](write.md) and [templates.md](templates.md) first.
