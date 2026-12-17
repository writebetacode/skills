# Daily

`daily` starts your day knowing what's waiting on you and ends it with a write-up you don't have to write: `/wbc:daily standup` gives yesterday, today and blockers; `/wbc:daily eod [day]` gives what got done, what's still to do and what's blocked.

## Why

What needs you is spread across hosts, trackers, chat and this week's repos, and writing up a day means piecing it together from sessions and commits.

## Behaviour

- Claude never starts it on its own. No argument gives the standup; any other word gets the two commands named.
- A standup always has Yesterday, Today and Blockers; an EOD, Done, Still to do and Blockers. An empty section says None.
- Yesterday is what got done the last day you worked, from its EOD or, without one, its sessions.
- Today is one numbered list: reviews and replies owed first, then update PRs, your PRs closest to merging, then tickets by priority. Each item is linked, says why it's there, and names the skill that starts it, with a PR's link.
- Reviews are listed oldest first: requests for your review, and PRs you reviewed that have new pushes. `daily` runs no review; you review each in a session of its own.
- A review file whose PR merged or closed is moved to merged or closed.
- The last EOD's Still to do joins Today like anything else; work with no PR or ticket yet sits with your PRs, and an item whose PR or ticket is no longer open is left out.
- Unanswered comments on your PRs join Today with what each asks, and each Dependabot or Renovate PR in your active repos gets an item.
- A reply owed shows the day it was first listed, the earliest standup that listed it, and ages out 21 weekdays after that day. The first standup after that names it once, and it never shows again.
- Blockers are your PRs waiting on review and earlier blockers that still hold.
- The standup is written straight away; you ask for changes after.
- Done is a past-tense bullet of 15 words or fewer per thing done or decided; Still to do holds what the day didn't cover. No secrets, paths or code.
- EOD reads the day's vault records, sessions from Claude Code and Antigravity CLI, your commits that day across your repos (even with no sessions), and each source's activity.
- Both go into that day's note in your vault, made from the daily template, filed by year and month. With no vault, it stops and points you to `/wbc:setup`.
- Sources come from `## Daily` in `~/.claude/CLAUDE.md`; with none set, it reads the CLIs you're logged in to and suggests `/wbc:setup`. It names any source it can't reach, and never posts, replies, merges or moves a ticket.

## Decisions

- **One skill, two words, two fixed formats**: Why: standup and EOD share sources and the EOD checks the standup's plan; you'd rather learn the two words than have `daily` guess; and one format each lets the next standup find the last EOD by its sections.
- **Sources in your global `~/.claude/CLAUDE.md`, and it writes only your day's note and review filing**: Why: it spans every repo and tracker, and acting is for the skill each Today item names.
- **Headed sections in a note from the vault's daily template, Today numbered**: Why: the note is yours to edit, a heading lets a rerun replace that day's section, Obsidian lists the day's records by itself, and the EOD, not checkboxes, records what got done.
- **Unfinished work joins Today, work with no PR sits with your PRs, and vault to-dos stay out**: Why: it's all today's work, a separate list showed an open PR twice, and vault to-dos are longer-term items, not today's commitments.
- **No reviews run, listed oldest first**: Why: each review is a big job that fills a session, so you start each in a fresh one, and you judge stacks yourself.
- **Written without a round first**: Why: settling Today one question at a time cost a round trip every morning.
- **A reply owed shows when it was first listed, and is named once after 21 weekdays**: Why: the date shows how long it has waited; if you haven't answered in about a month you weren't going to; plain weekdays are simpler to count than the days you ran a standup; and naming it once means nothing disappears unseen.
- **Update PRs right after reviews and replies**: Why: most merge once CI passes, and one left with tickets slips.
- **Each source's quirks handled at the source**: GitHub PR status is fetched per PR, since back-to-back searches tripped its rate limit; Jira's account ID is found first, since `updatedBy()` needs one and auth status prints only an email, with a `CHANGED BY` fallback; a local-only repo is skipped silently for update PRs, since it can't have any.
- **Active repos and commits across both harnesses**: the past 7 days' sessions in Claude Code and Antigravity CLI, plus related repos, ignoring plugin and config folders when labeling a session, and your commits even on days with no sessions. Why: work runs in both, and commits from a terminal or IDE belong in the EOD too.

## Out of scope

- Write-ups longer than a day, calendars and security alerts.
- Running reviews, ordering reviews by stack, and settling Today before writing.
- Vault to-dos, and marking any item as left over.
- A notes file outside a vault.

## Questions

- Where does a reply's first-listed day come from? → The earliest day note whose standup lists its link on a reply-owed line, one marked with its "since" date: carried over from the last standup alone, an aged-out reply its source still returns would come back as new, and a PR's link also shows up as a review or one of your PRs, which would date a new reply by those.

- Over 600 words before. Cut it? → Cut, with related decisions grouped, but it still runs past 600: every decision that still holds stays, as agreed with the lean-skills request.
