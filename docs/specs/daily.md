# Daily

`daily` is two commands you type to bookend a working day. `/wbc:daily standup`, or plain `/wbc:daily`, starts it: what you got done last time, everything waiting on you today as one numbered list, and what you're blocked on. `/wbc:daily eod`, optionally for an earlier day, ends it: what got done, what's still to do and what's blocked. Both go into that day's note in your knowledge vault, in the same few sections every time.

It sits around the other skills rather than among them. `setup` records the sources it reads and builds the vault it writes to. Each item on today's list names the skill that acts on it (`review`, `build`, `plan`), and `daily` itself acts on none of them. Its one bit of housekeeping, filing away finished reviews, it records through `vault`.

## Why it exists

Every morning, "what needs me?" has a scattered answer: a review request on one host, a teammate's question in a PR thread, a DM in chat, a failing check on your own PR, a ticket someone moved to you, a Dependabot bump in a repo you touched on Tuesday. Checking each place in turn takes a while, and something always slips. At the other end of the day, writing up what you did means piecing it together from sessions, commits and tickets, which is tedious enough that it often doesn't happen.

Reviews added a third chore: review files and their throwaway checkouts piled up after their PRs merged, until you deleted them by hand.

## The standup

A standup always has Yesterday, Today and Blockers, in that order, an empty one saying None. A fixed shape means every day's note reads the same, and the next standup can find the last EOD by its sections.

Yesterday is what got done on the last day you worked, up to a week back: that day's EOD if you wrote one, otherwise worked out from that day's sessions the way an EOD would be.

Today is one numbered list of everything waiting on you, in this order:

1. Reviews, oldest PR first: ones you've been asked for, and PRs you reviewed that have new pushes since, saying they need another look.
2. Replies you owe: mentions, threads, DMs and to-dos from your sources, plus each unresolved comment on your open PRs where the last word isn't yours, with what it asks.
3. Dependency update PRs from Dependabot or Renovate, open in your active repos.
4. Your own PRs closest to merging: failing CI, changes requested, conflicts, approved.
5. Tickets assigned to you and not done, by priority, with their status.

Reviews and replies come first because they unblock other people. Update PRs come right after, since most merge as soon as CI passes and one left down with the tickets slips day after day. Reviews used to be ordered by which had to merge first across stacked PRs; now they're simply oldest first, and you judge a stack yourself.

Each item links to the thing, says in a few words why it's there, and ends with the command that starts it, like `/wbc:review <url>` or `/wbc:plan ABC-123`. The command carries the full link, so it works whichever repo you start it from. The list is numbered, never checkboxes: it's an order to work through, and the EOD, not ticked boxes, records what got done.

What the last day left in Still to do joins Today as ordinary items, never marked as left over and never as a list of its own: a separate leftovers list once showed an open PR twice. So an item a source already lists shows once. A PR or ticket no source lists any more is taken as done or no longer yours and left out, unless that source couldn't be reached or hit its limit, so a source that failed never quietly drops your work. Work with no PR or ticket yet sits with your PRs, saying so, since it's your own work on its way to one.

Blockers are your other open PRs waiting on someone's review, drafts aside, and the last day's blockers that still hold.

The standup is written straight away, with no questions first. Settling Today one question at a time used to cost a round trip every morning; now you ask for changes after, if you want any.

The standup and EOD go into the day's note through a script that replaces only their own sections, so a rerun updates them instead of adding a second copy, and every other line in the note stays as it was. Which day counts as the last one worked is worked out by a script too, a week back at most, across weekends, month ends and last year's notes.

## Replies you owe

A reply you owe in a conversation shows when a standup first listed it, like "(since Dec 2)", so you can see how long someone has waited. The date comes from the earliest standup that listed it as a reply owed, not just yesterday's. Reading it that way matters twice: a reply that aged out but that its source still returns would otherwise come back as new, and a PR's link that also shows up as a review or as one of your PRs would otherwise start a reply's clock.

After 21 weekdays, about a month, it ages out. If you haven't answered by then you weren't going to, and the asker has usually moved on; before this, month-old questions kept coming back long after you'd dropped them. Plain weekdays are simpler to count than the days you happened to run a standup, which an earlier version counted. An aged-out reply isn't dropped silently. The first standup after it crosses the line names it once in its reply, linked, so nothing disappears without you seeing it, and then it's gone for good.

Only conversations age. An assignment, an approval someone asked of you, or a to-do in one of your sources stays until it's dealt with.

## The EOD

An EOD always has Done, Still to do and Blockers, the same fixed way. It's for today unless you name a day, and goes into that day's note unless you ask for it somewhere else.

Done has a short past-tense bullet, 15 words or fewer, for each thing done or decided, merging what sessions, commits, prompts and your sources each say about it. It says what changed, not which skill ran. Commits say what shipped; your prompts only say what you asked for, which isn't the same as it getting done. It names the repo when the day spans more than one, links PRs and tickets, and leaves out dead ends and chit-chat. No section ever holds secrets, file paths or code.

Still to do starts with each item on that day's Today that no Done bullet covers, then work started and not finished, saying what's left. That's how the EOD checks the morning's plan, and it's where the next standup picks up unfinished work. Blockers are what the day's work now waits on, like a PR waiting on review or a question nobody has answered, plus the morning's blockers nothing cleared.

To find the day's work it reads the records your vault links to that day (to-dos aside), your sessions, your commits and each source's activity. Its own runs never count as work.

## Where it looks

Its sources are the lines of a Daily section in your global Claude Code instructions, `~/.claude/CLAUDE.md`, which `setup` writes: GitHub, each GitLab host, Jira, and any connected tool such as Slack, with the channels or DMs to watch. They live there rather than in each repo because `daily` spans all your repos. With no such section it reads whichever of GitHub, GitLab and Jira you're logged into, and suggests `/wbc:setup`.

GitHub, GitLab and Jira are read through their command-line tools, which the plugin needs anyway; chat and docs tools go through the connected tool, since they have no usable command line. It reads only the hosts you named, except when looking for update PRs, where each active repo's own host counts. GitLab, Jira and update PRs stay even when one machine's sessions never touch them: cutting them on that basis was proposed and turned down, since GitLab and Jira are used at work and update PRs in personal repos.

Your active repos are the ones your Claude Code or Antigravity CLI sessions ran in over the past week, temp folders aside, plus the repos those list as related. That's where you work and what your work touches, rather than every repo on disk. Both tools count because work runs in both: reading only Claude Code once dropped a whole week of repos and commits.

Commits count even on days with no sessions, since work from a terminal or an IDE belongs in the EOD too, and they count on the day you wrote them, not the day a rebase recommitted them.

A few choices fit one source's quirks. GitHub PR status is fetched one PR at a time, since back-to-back searches tripped its rate limit even with no open PRs. Jira's daily activity needs your account ID, which its login status doesn't show, so it's looked up first, with a fallback when there's none. A repo with no remote is skipped quietly when looking for update PRs: it can't have any, and listing it as not checked every morning was noise.

## Filing away finished reviews

Each standup looks at the reviews still marked active in your active repos. One whose PR has merged or closed moves aside to merged or closed, its throwaway checkout and leftover posting files go, and `vault` records the move. It reads only which PR the review is for, leaving the findings to `review`. A checkout with uncommitted changes is never forced away: it stays, and the reply says so. The reply also names each review it filed that still has your threads unresolved on the PR, so a conversation you started isn't forgotten once its review is put away.

This stayed in `daily` when it stopped running reviews, since filing needs no review, only whether the PR is still open. It adds no line about the merge to the feature's note in the vault: your host already keeps that history, and hubs that logged every PR grew without saying anything new.

It files them with the same script `review` uses when a PR it reviewed has merged or closed, so a review file ends up in the same place, the same way, whichever skill got to it first.

## What it promises

- Only you start it. Claude never runs it on its own, and it takes only its two words: anything else gets the two commands named back, even when the meaning seems obvious, because you'd rather learn two words than have it guess.
- It changes only your day notes, which it files into year and month folders as it goes, and the filing of finished reviews. It never reviews, posts, replies, merges or moves a ticket: acting is for the skill each Today item names.
- In the day's note it writes only its own Standup or EOD section, placed above your own notes. A rerun replaces each of its sections in place, and every other line stays as you left it, since the note is yours. The note comes from your vault's day template, which in Obsidian lists the day's records by itself. If the day's name turns out to belong to some other note, it writes nothing and says so.
- With no vault it stops and points you to `/wbc:setup`. A mode that wrote to a plain notes file went when every skill moved to the vault, so records live in one place.
- A source it can't reach, or that refuses, is named as not checked, and the rest carries on. A list that came back as long as its limit is flagged as maybe holding more.

## What it leaves out

- Running reviews, first ones or re-reviews. It used to re-review PRs with new pushes during the standup, but each review is a big job that fills a session, so now it lists them with the command to start each one fresh.
- Write-ups longer than a day, like a weekly or sprint summary, turned down as something you'll never need.
- Calendars and security alerts. Of the dependency work, only the update PRs Dependabot and Renovate open make the list.
- Vault to-dos. They're longer-term things to get to when there's time, not today's commitments: pulling them into Today crowded the standup, and turning unfinished daily work into to-dos mixed the two. The EOD's Still to do carries day-to-day work instead.
