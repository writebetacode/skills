# Daily

`daily` starts your day knowing what's waiting on you and ends it with a write-up you don't have to write: `/wbc:daily standup` gives yesterday, today and blockers; `/wbc:daily eod [day]` gives what got done, what's still to do and what's blocked.

## Why

What needs you is spread across hosts, trackers, chat and this week's repos, and writing up a day means piecing it together from sessions and commits.

## What

It reads the sources named under `## Daily` in `~/.claude/CLAUDE.md` (GitHub, GitLab, Jira, connected tools like Slack), your sessions in Claude Code and Antigravity CLI and your commits, and writes the standup or EOD into that day's note in your vault. It changes nothing else, beyond filing away review files whose PR merged or closed.

## Decisions

- **One skill, two words, two fixed formats**: Why: standup and EOD share sources and the EOD checks the standup's plan; you'd rather learn the two words than have `daily` guess; and one format each lets the next standup find the last EOD by its sections.
- **It writes only your day's note and review filing; acting is for the skill each Today item names**: Why: it spans every repo and tracker, and each review is a big job that fills a session of its own.
- **Unfinished work joins Today, work with no PR sits with your PRs, and vault to-dos stay out**: Why: it's all today's work, a separate list showed an open PR twice, and vault to-dos are longer-term.
- **Written without a round first**: Why: settling Today one question at a time cost a round trip every morning.
- **A reply owed shows when it was first listed, and is named once after 21 weekdays**: Why: if you haven't answered in about a month you weren't going to, and naming it once means nothing disappears unseen.
- **Update PRs right after reviews and replies**: Why: most merge once CI passes, and one left with tickets slips.
- **No hub line when a reviewed PR merges**: Why: your host already keeps that history.
- **Each source's quirks handled at the source**: GitHub PR status per PR, since back-to-back searches tripped its rate limit; Jira's account ID first, since `updatedBy()` needs one; local-only repos skipped for update PRs.

## Acceptance criteria

- Only you start it; no argument gives the standup, and any word but `standup` or `eod` gets the two commands named.
- A standup always has Yesterday, Today and Blockers, and an EOD Done, Still to do and Blockers, an empty one saying None.
- Today is one numbered list, each item linked, saying why it's there and naming the skill that starts it: reviews and replies owed first, then update PRs, your PRs closest to merging, then tickets by priority.
- A reply owed shows `(since <day>)` and ages out after 21 weekdays, named once in the reply.
- Done is a past-tense bullet of 15 words or fewer per thing done or decided, with no secrets, paths or code.
- Both land in that day's vault note, filed by year and month; with no vault it stops and points to `/wbc:setup`.
- A source it can't reach is named as not checked, and it never posts, replies, merges or moves a ticket.

## Out of scope

- Write-ups longer than a day, calendars and security alerts.
- Running reviews, and marking any item as left over.
- A hub line for a merged PR.
