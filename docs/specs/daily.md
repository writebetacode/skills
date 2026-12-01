# Daily

`daily` is for starting your day knowing what's waiting on you, and ending it with a recap you don't have to write. `/wbc:daily` gathers what needs you and settles a plan; `/wbc:daily recap [day]` turns a day's work into bullets.

## Why

What needs you is spread across hosts, trackers, chat and this week's repos. Reviews you started go stale as authors push. Writing up a day means piecing it together from sessions and commits.

## Behaviour

- Claude never starts it on its own.
- The morning lists what's waiting, each linked with why: reviews, replies owed, dependency update PRs, your PRs and tickets.
- Work you left unfinished, from your last recap or last day's sessions, is listed with the rest like anything else: once, with nothing marking it as left over. Work with no PR or ticket yet sits with your PRs.
- A PR you reviewed with `review` gets re-reviewed into its review file, ready to post. One reviewed another way is listed once it has new pushes.
- It lists unanswered comments on your PRs, with what each asks.
- It lists the Dependabot and Renovate PRs open in your active repos, one item each.
- It proposes a numbered plan: reviews and replies, update PRs, your PRs closest to merging, then tickets by priority. Each item names the skill that starts it, with a PR's link so it works from whichever repo you're in. You settle the plan together, one question at a time.
- The recap is a past-tense bullet of 15 words or fewer per thing done or decided, with no secrets, paths or code. Plan items it misses are listed after the bullets as carried over.
- With a notes file set, the plan and recap go into that day's note, unless you ask for the recap elsewhere.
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

- **Morning and recap in one skill, picked by argument**: Why: they share sources, the recap checks the morning's plan, and you decide when your day starts and ends.
- **Sources in your global `~/.claude/CLAUDE.md`**: Why: `daily` spans all your repos.
- **Writes only your notes file, and review files through `review`**: Why: it spans every repo and tracker; acting is for the skill each plan item names. Not plans under `~/.claude/`, which Claude Code protects.
- **Plan and recap as headed sections of your note, the plan numbered**: Why: the note is yours to edit, a heading lets a rerun replace that day's, and the recap, not checkboxes, records what got done.
- **Unfinished work is part of the day, never a morning list of its own**: Why: it's all work for today, and a list of its own showed a PR that's still open twice. The recap keeps its carried-over list, which is where the morning finds it.
- **Work with no PR or ticket yet sits with your PRs**, saying it has no PR. Why: it's your own work on its way to a PR, and a heading of its own would be a second carried-over list.
- **Re-reviews only where a review file exists, through `review`, one at a time in your session**: Why: a first review is a bigger job you ask for, and `review` alone decides whether one is current.
- **Active repos: the main checkouts of the past 7 days' sessions, plus their related repos**: Why: it's where you work and what that touches.
- **Update PRs right after reviews and replies**: Why: most merge once CI passes, and one left with tickets slips.
- **Review files stay where `review` puts them**: Why: `daily` lists only open PRs, and moving files is `review`'s job.

## Out of scope

- Recaps longer than a day, calendars, security alerts, and reading old `## Recap` sections.
- A morning list of carried-over work, and marking any item as left over.

## Questions

- This spec now runs to about 700 words. Cut it? → No. Every line is a behaviour or a Decision made on purpose.
