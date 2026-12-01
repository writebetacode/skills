# Daily

`daily` is for starting your day knowing what's waiting on you, and ending it with a write-up you don't have to write. `/wbc:daily standup` puts yesterday's work, today's plan and your blockers in one fixed format; `/wbc:daily eod [day]` does the same for what got done, what's still to do and what's blocked.

## Why

What needs you is spread across hosts, trackers, chat and this week's repos. Reviews you started go stale as authors push. Writing up a day means piecing it together from sessions and commits.

## Behaviour

- Claude never starts it on its own. Run with no argument it gives the standup, and any other word gets the two commands named.
- A standup always has Yesterday, Today and Blockers. An EOD always has Done, Still to do and Blockers. An empty section says None.
- Yesterday is what got done the last day you worked, from its EOD or, without one, that day's sessions.
- Today is everything waiting on you, as one numbered list: reviews and replies, update PRs, your PRs closest to merging, then tickets by priority. Each item is linked, says why it's there, and names the skill that starts it, with a PR's link so it works from whichever repo you're in. You settle it together, one question at a time.
- What the last EOD left still to do joins Today like anything else: once, with nothing marking it as left over. Work with no PR or ticket yet sits with your PRs. An item whose PR or ticket is no longer open is left out.
- A standup's Blockers are your PRs waiting on someone's review, and earlier blockers that still hold.
- A PR you reviewed with `review` gets re-reviewed into its review file, ready to post. One reviewed another way is listed once it has new pushes.
- Today includes unanswered comments on your PRs, with what each asks, and the Dependabot and Renovate PRs open in your active repos, one item each.
- Done is a past-tense bullet of 15 words or fewer per thing done or decided. Still to do holds the standup items the day didn't cover and work you started and didn't finish. An EOD has no secrets, paths or code.
- With a notes file set, the standup and EOD go into that day's note, unless you ask for the EOD elsewhere.
- It names any source it can't reach as not checked, and says when a list may hold more than it read.
- With no sources set, it reads the CLIs you're logged in to and suggests `/wbc:setup`.
- It never posts, replies, merges or moves a ticket.

## Sketch

`{date}` becomes the day. A source beyond GitHub, GitLab and Jira names its connected tool.

```md
## Daily
- Notes: ~/vault/Daily/{date}.md, under `## Claude`
- GitHub
- Jira
- Slack: Slack connector; DMs and mentions in #shop-dev
```

## Decisions

- **Standup and EOD in one skill, picked by argument**: Why: they share sources, the EOD checks the standup's plan, and you decide when your day starts and ends.
- **Each has one set format**: Why: every day's note reads the same, and the next standup picks up the last EOD by its sections.
- **Sources in your global `~/.claude/CLAUDE.md`**: Why: `daily` spans all your repos.
- **Writes only your notes file, and review files through `review`**: Why: it spans every repo and tracker; acting is for the skill each Today item names. Not plans under `~/.claude/`, which Claude Code protects.
- **Standup and EOD as headed sections of your note, Today numbered**: Why: the note is yours to edit, a heading lets a rerun replace that day's, and the EOD, not checkboxes, records what got done.
- **Unfinished work is part of Today, never a list of its own**: Why: it's all work for today, and a list of its own showed a PR that's still open twice.
- **Work with no PR or ticket yet sits with your PRs**, saying it has no PR. Why: it's your own work on its way to a PR.
- **Re-reviews only where a review file exists, through `review`, one at a time in your session**: Why: a first review is a bigger job you ask for, and `review` alone decides whether one is current.
- **Active repos: the main checkouts of the past 7 days' sessions, plus their related repos**: Why: it's where you work and what that touches.
- **Update PRs right after reviews and replies**: Why: most merge once CI passes, and one left with tickets slips.
- **Review files stay where `review` puts them**: Why: `daily` lists only open PRs, and moving files is `review`'s job.

## Out of scope

- Write-ups longer than a day, calendars, security alerts, and reading old `## Recap` sections.
- A list of carried-over work, and marking any item as left over.
- The `recap` argument, and listing what's waiting under headings by kind, apart from Today.

## Questions

- This spec runs over 600 words. Cut it? → No. Every line is a behaviour or a Decision made on purpose.
