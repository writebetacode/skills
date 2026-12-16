# Daily

`daily` is for starting your day knowing what's waiting on you, and ending it with a write-up you don't have to write. `/wbc:daily standup` puts yesterday's work, today's plan and your blockers in one fixed format; `/wbc:daily eod [day]` does the same for what got done, what's still to do and what's blocked.

## Why

What needs you is spread across hosts, trackers, chat and this week's repos. Reviews you started go stale as authors push, and their files pile up once the PRs merge. Writing up a day means piecing it together from sessions and commits.

## Behaviour

- Claude never starts it on its own. Run with no argument it gives the standup, and any other word gets the two commands named.
- A standup always has Yesterday, Today and Blockers. An EOD always has Done, Still to do and Blockers. An empty section says None.
- Yesterday is what got done the last day you worked, from its EOD or, without one, that day's sessions.
- Today is everything waiting on you, as one numbered list: reviews and replies, update PRs, your PRs closest to merging, then tickets by priority. Each item is linked, says why it's there, and names the skill that starts it, with a PR's link so it works from whichever repo you're in. You settle it together, one question at a time.
- Reviews in Today come in the order they need to merge: a PR before any PR that builds on it, across repos too, with any review whose request says it's urgent first, after only the reviews it builds on.
- What the last EOD left still to do joins Today like anything else: once, with nothing marking it as left over. Work with no PR or ticket yet sits with your PRs. An item whose PR or ticket is no longer open is left out.
- Vault to-dos stay out of `daily`: standup doesn't pull them into Today, and EOD doesn't create or close them. Unfinished work with no PR or ticket carries over through the EOD's Still to do, with or without a vault.
- A standup's Blockers are your PRs waiting on someone's review, and earlier blockers that still hold.
- Every review still active in your active repos goes through `review` each morning. One whose PR has new commits gets a fresh re-review, ready for you to go through with `review` and post, without a walk in the standup itself, and one whose PR merged or closed is filed away. A PR reviewed another way is listed once it has new pushes.
- Today includes unanswered comments on your PRs, with what each asks, and the Dependabot and Renovate PRs open in your active repos, one item each. Active repos with no `origin` remote are skipped silently when checking update PRs, since a local-only repo has no remote PRs.
- On GitHub, standup checks your open PRs' conflicts, review status and failing checks per PR rather than with repeated search queries, avoiding GitHub's search rate limit.
- A reply owed on a thread that's been quiet for more than two weeks stays out of Today, and the reply with the standup names what it left out, so you can bring one back.
- Done is a past-tense bullet of 15 words or fewer per thing done or decided. Still to do holds the standup items the day didn't cover and work you started and didn't finish. An EOD has no secrets, paths or code.
- On Jira, EOD looks up your account ID before querying that day's updated issues, and falls back to issues assigned to, reported by, or transitioned by you on that day when no account ID can be found.
- Active repos and daily sessions read transcripts from both Claude Code and Antigravity CLI when present, silently skipping whichever folder isn't there and failing only when neither exists.
- When inferring an Antigravity CLI session's folder or skills, harness and plugin config folders are ignored; a session that only touched vault files shows the vault folder without adding the vault to git-commit or active-repo scanning, and skills are counted only when loaded from installed plugin or skill folders rather than ordinary tracked repo files.
- For EOD, `daily` still lists commits you authored that day across that day's session repos, your active repos and the current checkout even on days with no recorded sessions.
- With a vault, the standup and EOD go into that day's note there, made from the daily template when it's missing. Without one, they go into the notes file you set, created empty when missing. Either way, you can ask for the EOD elsewhere.
- With a vault, day notes sit in a folder for their year and month, and a year that's over moves to `daily/past-years/`, so no folder grows long.
- With a vault, the EOD starts from the records that link to the day, then fills in from your sessions and commits.
- It names any source it can't reach as not checked, and says when a list may hold more than it read.
- With no sources set, it reads the CLIs you're logged in to and suggests `/wbc:setup`.
- It never posts, replies, merges or moves a ticket.

## Sketch

`{date}` becomes the day. A source beyond GitHub, GitLab and Jira names its connected tool. With a vault there's no `Notes:` line, since the day's note is the vault's.

```md
## Daily
- Notes: ~/notes/{date}.md, under `## Claude`
- GitHub
- Jira
- Slack: Slack connector; DMs and mentions in #shop-dev
```

## Decisions

- **Standup and EOD in one skill, picked by argument**: Why: they share sources, the EOD checks the standup's plan, and you decide when your day starts and ends.
- **Only the two words**: any other text gets the two commands named, even when it clearly means one of them. Why: you'd rather learn them than have `daily` guess.
- **Each has one set format**: Why: every day's note reads the same, and the next standup picks up the last EOD by its sections.
- **Sources in your global `~/.claude/CLAUDE.md`**: Why: `daily` spans all your repos.
- **Writes only the day's note and where day notes sit, and what `review` keeps for a PR (its review file, worktrees and post files) through `review`**: Why: it spans every repo and tracker; acting is for the skill each Today item names. Not plans under `~/.claude/`, which Claude Code protects.
- **Standup and EOD as headed sections of your note, Today numbered**: Why: the note is yours to edit, a heading lets a rerun replace that day's, and the EOD, not checkboxes, records what got done.
- **Unfinished work is part of Today, never a list of its own**: Why: it's all work for today, and a list of its own showed a PR that's still open twice.
- **Work with no PR or ticket yet sits with your PRs**, saying it has no PR. Why: it's your own work on its way to a PR.
- **Re-reviews only where a review file exists, through `review`, one at a time in your session**: Why: a first review is a bigger job you ask for, and `review` alone decides whether one is current.
- **Every active review is walked, not only open PRs'**: Why: files and worktrees for merged PRs piled up until you deleted them by hand, and listing only open PRs never reached them. `review` does the filing away, since its files are its job. Not leaving them where `review` put them, as before.
- **Reviews ordered by what has to merge first**: Why: you asked for that order three times, and reviewing a PR before the one it builds on means reading it again once that one changes.
- **A reply owed leaves Today after two quiet weeks**: Why: a month-old question kept coming back after you'd dropped it, and by then the asker has usually moved on. Two weeks is a rough line. Named in the reply, so nothing disappears unseen.
- **Vault to-dos stay separate from `daily`**: Why: vault to-dos are longer-term items to tackle when you have time, not today's commitments. Pulling them into Today crowded the standup, and turning unfinished daily work into to-dos mixed the two. The EOD's Still to do carries unfinished day-to-day work instead, with or without a vault.
- **GitHub PR status fetched per PR instead of repeated searches**: Why: firing four back-to-back PR searches tripped GitHub's search rate limit even with zero open PRs, while a single per-PR lookup already ran for merge conflicts and returns review and check status too.
- **Jira activity resolves the user's account ID first**: Why: Jira Cloud's `updatedBy()` rejects nested `currentUser()` and requires an account ID, while Jira auth status only prints an email address. Resolving the ID from the user's issues keeps `updatedBy()` working without extra setup, and a `CHANGED BY` fallback covers accounts with no assigned or reported issues.
- **The day's note comes from the vault's daily template**: Why: in Obsidian the template lists the day's records by itself, so `daily` writes only its two sections into a note that's otherwise yours.
- **Active repos: the main checkouts of the past 7 days' sessions across Claude Code and Antigravity CLI, plus their related repos**: Why: work runs across both harnesses, and reading only Claude Code dropped repos and commits after a week spent in Antigravity CLI.
- **Antigravity CLI session detection ignores plugin and config folders**: Why: reading an installed plugin skill during a vault session previously labeled the session with the plugin directory, and matching any `SKILL.md` read inside a repo falsely counted edited repo files as invoked skills.
- **Local-only repos are skipped silently for update PRs**: Why: a repo with no `origin` remote can never have Dependabot or Renovate PRs, so listing it under Not checked every morning was pure noise.
- **Commits scan active repos even without same-day sessions**: Why: commits made from the terminal, an IDE or another tool still belong in the day's EOD.
- **Update PRs right after reviews and replies**: Why: most merge once CI passes, and one left with tickets slips.

## Out of scope

- Write-ups longer than a day, calendars, security alerts, and reading old `## Recap` sections.
- A list of carried-over work, and marking any item as left over.
- The `recap` argument, and listing what's waiting under headings by kind, apart from Today.
- A template for a notes file outside the vault.
- Skipping commit discovery on days with no recorded sessions.
- Reporting local-only repos as not checked during update PR checks.

## Questions

- This spec runs over 600 words. Cut it? → No. Every line is a behaviour or a Decision made on purpose.
