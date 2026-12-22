---
name: ticket
description: GitHub or GitLab issues and Jira work items. Use when asked to file, open, log or write up a bug, feature or task as a ticket, issue or work item; to find tickets; or to view, edit, comment on, assign, link, close or reopen one.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

After a compaction, read again each file your current step names before going on: only this file comes back by itself.

Tracker, first match: a Jira key (`ABC-123`), URL or named tracker; the branch's ticket, from `${CLAUDE_PLUGIN_ROOT}/bin/wbc repo ticket` (`none` → next; a key like `ABC-123` → Jira; `#123`, like a bare `#123` → origin's host, per `${CLAUDE_PLUGIN_ROOT}/bin/wbc repo host`, its `none` → Jira if named, else ask); else ask once, offering origin's host.

Read [github.md](github.md), [gitlab.md](gitlab.md) or [jira.md](jira.md). List or search: ≤20 results: key, title, status, assignee, URL. Any write → [write.md](write.md) and [templates.md](templates.md) first.
