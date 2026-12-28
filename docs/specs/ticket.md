# Ticket

## What it is

`ticket` is how you and the other skills work with a team's tracker without leaving the session: GitHub issues, GitLab issues and Jira work items. You can ask it to file a bug, feature or task, to find tickets, or to view, edit, comment on, assign, link, close or reopen one, in the repo you're in or one you name. A comment of yours can be reworded or deleted too.

Other skills lean on it. `plan` writes each of its tickets by `ticket`'s templates and files them through it when you ask, so a planned ticket and a hand-filed one look the same. `review` reads the ticket a PR names, to know what the change is meant to solve, and corrects it through `ticket` where a fix to your own change made it untrue. `vault` asks it for a ticket's title or parent when it needs to know which feature a ticket belongs to.

It works out which tracker you mean from what you give it: a Jira key, a ticket link, a tracker you name, the ticket in your branch name, or a bare `#123`, which means the repo's own host. With none of those, it asks you once, offering the repo's host as the likely answer, rather than filing somewhere you didn't mean.

It covers all three trackers on purpose. Sessions on one machine may only ever touch GitHub, but GitLab and Jira are what the maintainer uses at work, so cutting them was turned down.

## Why it exists

Filing by hand means leaving your session for the tracker and writing it all up there. And two habits make a hand-filed ticket cost more than it should. Nobody checks whether the problem is already tracked, so one bug spreads across several tickets and the team triages it more than once. And whoever files it writes down the fix they have in mind, which ties the person who picks it up to a guess made before anyone looked at the code.

`ticket` lets you file from where you are, runs the duplicate search every time, and writes tickets that describe the problem, never a fix.

## A ticket says what and why, never how

Every title, body and comment says what people see or want and why it matters to them. It never names causes, code, files or fixes, even when your request does. "An empty cart's checkout shows 0.00" is a ticket; "Add a null check in cartTotal()" is a guess about the fix. Whoever picks the ticket up chooses the fix, and a fix written into the ticket steers them toward it whether it's right or not.

Each kind has its own template, because each needs different things before anyone can act on it. A bug has a short description of what goes wrong and for whom, steps to reproduce, what should happen against what does, and acceptance criteria, so someone can see the problem for themselves and know when it's gone. A feature has a short description of what it adds and for whom, why it's needed, and acceptance criteria. A task, like a chore, refactor or docs change, takes the feature's shape, its description saying what changes. Titles read `<type>: <Summary>` on GitHub and GitLab; Jira has its own type field, so a Jira title is the summary alone.

When the team already has a way of writing tickets, theirs wins. Before filing, it reads the project's three latest tickets of the same kind, and when they share a shape (their own headings, sections, way of writing acceptance criteria) the new ticket follows it while still carrying everything the template would. Its tickets then read like the team's own and nobody has to rewrite them, and `plan`'s tickets, written the same way for a tracker the plan names, can be filed as they stand. On Jira it writes no checkboxes, since Jira shows them as literal brackets.

Nothing it writes credits an AI. Teammates read a ticket as yours, and the commits already credit the model.

## It looks before it files

Before every new ticket, it searches the project it's filing in, open and closed tickets alike, for the same problem or request, and acts on the closest match without asking:

- An open ticket about the same problem gets your new case as a comment, and nothing new is filed. A duplicate costs the team more than a comment does, and the comment lands where the work already is. It changes nothing else on that ticket, since someone may be building against it.
- A closed ticket, or an open one that's only related, gets a new ticket linked to it as related. A closed match is history worth linking, so whoever picks up the new one sees what came before.
- With no match, it files as asked.

Tickets the request itself names or files never count as matches: its parent, the siblings filed alongside it, a ticket you asked to link. Otherwise filing a set of children would match each one against the last.

When the search can't do its job, filing wins. If the tracker refuses the comment on a match, it files the new ticket anyway, naming the match as related in its body. If the search itself fails, it files and tells you the search didn't run, with the tracker's error. Losing the report is worse than a possible duplicate.

The match rule used to be bigger. It once told work in progress from work not started, filing a follow-up beside a ticket someone was building and folding the new case into the acceptance criteria of one nobody had picked up. That took a lookup per tracker to tell the two apart, and editing a match's criteria moves the target for whoever owns it. A comment gets the case to the right place without either, so a match never gets a follow-up ticket, edited criteria, or the new request's parent and links.

It searches only before a new ticket, never before an edit, comment or other write, since those go to a ticket you named. And it searches only the project it's filing in: a match in another project would mean commenting on or linking work you don't own.

Which tracker a ticket goes to starts from the branch's ticket, read by the same shared command `commit` and `pr` use.

## Finding tickets

Tickets are found by words, state, label and whose they are, yours or a teammate's, and by the parent they sit under, since a ticket shows its parent but not what's beneath it. Jira's can be found by type and status too, which the others don't have. A list stops at twenty and says there may be more.

## How it writes

It writes straight away, with a draft first only when you ask for one, or when it's rewording a comment that's already posted. It asks only for what it can't work out and mustn't guess: on Jira, a project key, work item type or status it doesn't know, or one the tracker rejects. New tickets are assigned to you.

Every write reaches only a ticket you or your pull request named, or the match its search found, one ticket at a time, never a batch through a query, which could reach tickets nobody meant to touch. An edit changes only what you named and leaves the rest as it was. Jira keeps a ticket's text in a format of its own, which can hold more than Markdown can say: panels, tables, mentions, attached files, underlined or colored words. A new body for a ticket holding one of those, or anything else a trip through Markdown would change, is refused, naming what it would lose, and you change that ticket in Jira. It never deletes a ticket, and it closes one only when you ask: a merged PR doesn't make a ticket done, since tickets go through steps like QA or a release candidate first.

Links (parent, blocks, blocked by, related) use the tracker's own link where it has one, so the tracker shows the dependency. Where it has none, or refuses one, a line at the end of the body says it instead, like `Parent: #40`. It adds links and labels only when you ask, with two exceptions that need no asking: the related link to a match, and a new child's link to its parent.

A comment you've posted is reworded in place or deleted, only ever one of your own, though the trackers would let some people change anyone's. You see the new wording first, since a teammate may have read the old. If someone has answered in the same thread, you're told who before it's deleted. A Jira comment only some people can see, or one holding what Markdown can't say, is left for you to change there: a rewrite could show it to everyone, or lose part of it.

Its reply says what it did and links every ticket it touched.

## The knowledge vault

When you keep a knowledge vault, each ticket it files or links goes onto its feature's note, with its title and full link, so the note lists the tickets that make up the feature. Nothing else it does saves anything: viewing, searching, editing or commenting doesn't change which tickets make up a feature.

## What it leaves out

- Deleting tickets, and changing several at once through a query.
- Moving a ticket because its work merged. You ask for that, or do it yourself.
- A Jira ticket's priority, sprint, due date and attachments. Its command-line tool can't set them, so you do that in Jira.
- Links between two trackers. Neither can show the other's, so the link is a line in the body.
