# Daily

`daily` is two commands you type to bookend a working day. `/wbc:daily standup`, or plain `/wbc:daily`, starts it: what you got done last time, everything waiting on you today, and what you're blocked on. `/wbc:daily eod`, optionally for an earlier day, ends it: what got done, what's still to do and what's blocked. Both go into that day's note in your knowledge vault, in the same few sections every time, your own work kept apart from what others need from you, and each ticket shown with its PR and chat threads.

It sits around the other skills rather than among them. `setup` records the sources it reads and builds the vault it writes to. Each item on today's list names the skill that acts on it (`review`, `build`, `plan`), and `daily` itself acts on none of them. Its one bit of housekeeping, filing away finished reviews, it records through `vault`.

## Why it exists

Every morning, "what needs me?" has a scattered answer: a review request on one host, a question in a PR thread, a DM in chat, a failing check, a ticket moved to you, a Dependabot bump. Checking each place takes a while, and something always slips. At the other end of the day, writing up what you did means piecing it together from sessions, commits and tickets, which is tedious enough that it often doesn't happen.

Reviews added a third chore: review files and their throwaway checkouts piled up after their PRs merged, until you deleted them by hand.

A flat list also mixed your own work with what others were waiting on you for, and scattered one piece of work across lines: a ticket on one, its PR on another, and the chat thread asking for a review nowhere, so marking that thread with an emoji meant searching chat for it.

## Mine and for others

The standup's Yesterday and Today and the EOD's Done and Still to do each split into two groups, For others, then Mine. For others is what someone is waiting on you for: reviews, PRs you reviewed that changed since, and replies you owe. Mine is your own work: your PRs, your tickets, dependency update PRs in your repos, and work with no PR or ticket yet. For others leads because it unblocks other people.

Two cases could go either way. A reply you owe on your own PR sits under that PR in Mine, since answering it is part of getting your work merged. Update PRs go in Mine: nobody asks for them by name, but keeping your repos current is your upkeep, and a third group would blur the two questions the split answers.

A group with nothing in it is left out, and a section with nothing at all still says None. The two names stay the same every day rather than being picked to fit each one: the next standup and EOD read these sections back, and a note that reads the same way daily is quicker to scan.

Blockers stay one list: a blocker is stuck whoever's work it is, and the list is short.

## Related things together

What belongs to one piece of work shows as one item. A ticket of yours heads it, with its PR and the chat threads about it as sub-bullets; a PR with no ticket of yours heads it, with its threads beneath. A teammate's PR you're reviewing heads its own item even when it names their ticket, since their ticket isn't on your list. Nesting goes one level deep: a ticket with two PRs lists both, then its threads.

A PR belongs to a ticket only when it says so: the ticket it closes, the key or number in its title or description, else the one its branch name carries, read the way every other skill reads it. Similar titles aren't a link: a wrong guess hides an item under work it isn't part of.

A chat thread belongs to an item when it links that item's PR or ticket, like the message asking for a review. It's linked at its first message, the one people react to, so you can click straight through and add your emoji for approved or looking into it. `daily` only links threads: your reactions are your own record of where you stand.

Each thing shows once. A thread that's also a reply you owe shows under its item, not again on its own, and a PR under its ticket isn't listed by itself too.

## The standup

A standup always has Yesterday, Today and Blockers, in that order, an empty one saying None. A fixed shape means every day's note reads the same, and the next standup can find the last EOD by its sections.

Yesterday is what got done on the last day you worked, up to a week back: that day's EOD if you wrote one, its groups and nesting kept, otherwise worked out from that day's sessions the way an EOD would be.

Today lists everything waiting on you, each group numbered, in this order:

1. For others: reviews, oldest PR first: ones you've been asked for, and PRs you reviewed that have new pushes since, saying they need another look.
2. For others: replies you owe, from mentions, threads, DMs and to-dos in your sources, with what each asks.
3. Mine: dependency update PRs from Dependabot or Renovate, open in your active repos.
4. Mine: your own PRs closest to merging (failing CI, changes requested, conflicts, approved), each with the unresolved comments on it where the last word isn't yours.
5. Mine: tickets assigned to you and not done, by priority, with their status.

Update PRs come right after replies, since most merge as soon as CI passes and one left down with the tickets slips day after day. A ticket with a PR sits where its PR would, being further along than one with none. Reviews are simply oldest first, and you judge a stack yourself.

Each item links to the thing, says in a few words why it's there, and ends with the command that starts it, like `/wbc:review <url>` or `/wbc:plan ABC-123`, carrying the full link so it works from any repo; a ticket with a PR takes the PR's command, the next step. Sub-bullets are links with a few words each and no commands. Groups are numbered, never checkboxes: an order to work through, with the EOD, not ticked boxes, recording what got done.

What the last day left in Still to do joins Today as ordinary items, never marked as left over and never as a list of its own: a separate leftovers list once showed an open PR twice. A PR or ticket no source lists any more is taken as done or no longer yours and left out, unless that source couldn't be reached or hit its limit, so a source that failed never quietly drops your work. Work with no PR or ticket yet sits with your PRs, saying so.

Blockers are your other open PRs waiting on someone's review, drafts aside, and the last day's blockers that still hold.

The standup is written straight away, with no questions first: settling Today one question at a time cost a round trip every morning, so you ask for changes after.

Which day counts as the last one worked is a command's call, a week back at most, across weekends, month ends and last year's notes.

## Replies you owe

A reply you owe in a conversation shows when a standup first listed it, like "(since Dec 2)", so you can see how long someone has waited, wherever it sits in the list. The date comes from the earliest standup that listed it as a reply owed, not just yesterday's: otherwise a reply that aged out but that its source still returns would come back as new, and a PR's link listed as a review or one of your PRs would start a reply's clock.

After 21 weekdays, about a month, it ages out: by then you weren't going to answer, and the asker has usually moved on, where before month-old questions kept coming back. Plain weekdays are simpler to count than days you ran a standup. The first standup past the line names it once in its reply, linked, so nothing disappears unseen.

Only conversations age. An assignment, an approval someone asked of you, or a to-do in one of your sources stays until it's dealt with.

## The EOD

An EOD always has Done, Still to do and Blockers, the same fixed way. It's for today unless you name a day, and goes into that day's note unless you ask for it somewhere else.

Done has a short past-tense bullet, 15 words or fewer, for each thing done or decided, merging what sessions, commits, prompts and your sources each say about it. It says what changed, not which skill ran: commits say what shipped, while your prompts only say what you asked for. It names the repo when the day spans more than one, links PRs and tickets, and leaves out dead ends and chit-chat. No section ever holds secrets, file paths or code.

Done and Still to do split and nest the way the standup does: work done for a ticket has the ticket as its bullet, its PR and threads beneath, and a review you finished goes under For others with its thread, so you can go mark it.

Still to do starts with each item on that day's Today that no Done bullet covers, then work started and not finished, saying what's left. That's how the EOD checks the morning's plan, and it's where the next standup picks up unfinished work. Blockers are what the day's work now waits on, like a PR waiting on review or a question nobody has answered, plus the morning's blockers nothing cleared.

To find the day's work it reads the records your vault links to that day (to-dos aside), your sessions, your commits and each source's activity. Its own runs never count as work.

## Where it looks

Its sources are the lines of a Daily section in your global Claude Code instructions, `~/.claude/CLAUDE.md`, which `setup` writes: GitHub, each GitLab host, Jira, and any connected tool such as Slack, with the channels or DMs to watch. They live there rather than in each repo because `daily` spans all your repos. With no such section it reads whichever of GitHub, GitLab and Jira you're logged into, and suggests `/wbc:setup`.

GitHub, GitLab and Jira are read through one command, which hands back what's waiting on you already sorted, grouped and nested this way. A model used to run a dozen commands and sort the answers itself, which was slow and now and then put something in the wrong place. What's left to it is judgment, like what a chat message asks of you. Chat and docs tools go through the connected tool, since they have no usable command line. A chat source is also searched for threads linking each item's PR or ticket; with none, items have no threads. It reads only the hosts you named, except when looking for update PRs, where each active repo's own host counts. GitLab, Jira and update PRs stay even on a machine whose sessions never touch them: they're used at work and in personal repos.

Your active repos are the ones your Claude Code or Antigravity CLI sessions ran in over the past week, temp folders aside, plus the repos those list as related: where you work and what your work touches, rather than every repo on disk. Both tools count because reading only Claude Code once dropped a whole week of repos and commits.

Commits count even on days with no sessions, since work from a terminal or an IDE belongs in the EOD too, and they count on the day you wrote them, not the day a rebase recommitted them.

A repo with no remote is skipped quietly for update PRs: it can't have any, and naming it every morning was noise.

## Filing away finished reviews

Each standup looks at the reviews still marked active in your active repos. One whose PR has merged or closed moves aside, its throwaway checkout and posting files go, and `vault` records the move. It reads only which PR the review is for, leaving findings to `review`. A checkout with uncommitted changes is never forced away; the reply says it stayed, and names each filed review with your threads still unresolved on its PR, so a conversation you started isn't forgotten.

Filing stayed in `daily` when it stopped running reviews, since it needs only whether the PR is open. It logs no merge on the feature's note: your host keeps that history, and hubs that logged every PR grew without saying anything new. It uses the same command as `review`, so a file ends up in the same place whichever skill got there first.

## What it promises

- Only you start it, and it takes only its two words: anything else gets the two commands named back, even when the meaning seems obvious, since learning two words beats a guess.
- It changes only your day notes, which it files into year and month folders as it goes, and the filing of finished reviews. It never reviews, posts, replies, merges, moves a ticket, or reads or adds a reaction in chat: acting is for the skill each Today item names, and your reactions are yours. The commands it reads the hosts through have no way to change anything.
- In the day's note, made from your vault's day template, it writes only its own Standup or EOD section, above your own notes; a rerun replaces it in place, and every other line stays as you left it. If the day's name belongs to some other note, it writes nothing and says so.
- With no vault it stops and points you to `/wbc:setup`, since every record lives in the vault.
- A source it can't reach, or that refuses, is named as not checked, and the rest carries on. A list that came back as long as its limit is flagged as maybe holding more.

## What it leaves out

- Running reviews, first ones or re-reviews: each fills a session, so it lists them with the command to start each one fresh.
- Write-ups longer than a day, like a weekly or sprint summary, turned down as something you'll never need.
- Where you stand on a review in chat. Your emoji on a thread are your own mark, added by hand; `daily` links the thread and stops there.
- Calendars and security alerts. Of the dependency work, only the update PRs Dependabot and Renovate open make the list.
- Vault to-dos: they're longer-term, not today's commitments, and pulling them into Today crowded the standup. Still to do carries day-to-day work instead.
