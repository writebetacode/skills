---
name: daily
description: Plan your day from what's waiting on you across GitHub, GitLab, Jira and connected tools like Slack, or recap a day's work as bullets in the terminal or your notes. No argument plans today; `recap`, optionally with a day, recaps.
disable-model-invocation: true
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

No argument → Plan. `recap`, optionally a day → Recap that day (today if none; local time).

Sources: `## Daily` in the loaded `~/.claude/CLAUDE.md`, a line each:

- `Notes:` a file path (`{date}` → YYYY-MM-DD) and an optional heading.
- `GitHub`, `GitLab: <host>`, `Jira` → [sources.md](sources.md).
- Anything else (`Slack: <tool>, <channels>`) → the connected tool it names.

No section → GitHub and Jira if their login check in sources.md passes, and each GitLab host `glab auth status --all` shows logged in; end the reply suggesting `/wbc:setup`.

Read only: change nothing but the notes file and review files (re-reviewed through `review`); never post, reply, merge or move a ticket: acting is for the skill each plan item names. A source you can't reach → `Not checked: <source>: <why>` in the reply; carry on.

## Plan

1. Gather from each source:
   - Waiting on the user: review requests, unanswered mentions, threads, DMs, to-dos.
   - Active repos, for the next two: `${CLAUDE_SKILL_DIR}/active-repos.sh`, one main checkout per line.
   - PRs they reviewed, and comments on their own PRs (each unresolved thread or comment whose last word isn't theirs → Replies owed, with what it asks): [reviews.md](reviews.md).
   - Update PRs (Dependabot, Renovate) in each active repo: [updates.md](updates.md).
   - Their open PRs/MRs: failing CI, changes requested, approved, conflicts.
   - Tickets assigned to them and not done, with status.
   - Unfinished work: the latest earlier recap in the notes (≤7 days back): its `Carried over` list, if any. No recap → `${CLAUDE_SKILL_DIR}/sessions.sh <day>` for the last earlier day with sessions (≤7 days back), unfinished work only. Each is one more of today's items, never marked as left over, since it's all today's work: already gathered above → nothing added; naming a PR or ticket no source lists → left out, since it's merged, closed or no longer theirs (that source hit its limit or wasn't reached → kept); else under the heading it fits, work with no PR or ticket yet under Your PRs, saying it has no PR.
2. Show what's waiting under Reviews (re-reviewed PRs included), Replies owed, Updates, Your PRs, Tickets (empty → leave out): each item linked, then why it's there in ≤15 words.
3. Propose today's plan, numbered, never checkboxes (the recap, not ticks, records what got done): unblocking others first (reviews, replies), then update PRs, then their PRs closest to merging, then tickets by priority. Each item names the skill to start it with, a PR by its URL since this session may not be in its repo: `/wbc:review <url>`, `/wbc:build <url>`, `/wbc:plan ABC-123`.
4. Settle it via `same-page`; show the changed plan in full outside it. Agreed → notes file set → write it per Notes as `Plan`. Reply: the plan, and the notes path if written.

## Recap

1. `${CLAUDE_SKILL_DIR}/sessions.sh <YYYY-MM-DD>`: each session that day, by start time (folder, branch, title, PRs, the skills Claude ran, the user's prompts, Claude's last reply), then the user's commits that day per repo. Plus each source's activity that day. Leave out daily's own runs.
2. Write bullets:
   - One per thing done or decided, not per session, prompt or source; merge what several say about the same thing. Commits say what shipped; prompts only what was asked.
   - Past tense, ≤15 words; the repo when there's more than one; PR and ticket numbers when known.
   - Unfinished → "Started …"; dead ends and chit-chat → left out. No secrets, paths or code.
   - ✗ `- Ran the build skill on .ai/plan/empty-cart-total; the review found 0 issues`
   - ✓ `- Fixed the empty-cart total in shop (PR #142)`
3. That day's plan (its note's `Plan` section): each item no bullet covers → a `Carried over:` list after the bullets.
4. Where: as asked; else the notes file, per Notes, as `Recap`; else the terminal.
5. Reply: the bullets; written to a file → its path too.

## Notes

The day's file, created if missing; the Notes heading in it, added at the end if missing. `Plan` or `Recap`: a section with that title, one level below that heading (no heading → `##`). One already there → replace it, up to the next heading at its level or above; else add it at the end of the heading's section (no heading → of the file). Keep the rest byte-for-byte.
