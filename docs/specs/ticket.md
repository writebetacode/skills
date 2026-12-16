# Ticket

`ticket` files, finds and updates GitHub, GitLab and Jira tickets from your session, for you and other skills. Its tickets say what and why, never how, and it checks for the same problem before filing.

## Why

Filing by hand means leaving your session, the duplicate search is easy to skip, and a ticket that names a fix ties whoever picks it up to a guess.

## What

It works through `gh`, `glab` and `acli`, in the current repo or one you name. `plan` and `review` read tickets through it, and `plan` writes its own with its templates.

## Behaviour

- It picks the tracker from a Jira key, a link, a tracker you name or your branch's ticket, else asks once; a bare `#123` means origin's host. With no `origin` remote, it uses Jira when named or asks.
- Lists and searches only read, showing up to 20 tickets.
- It writes straight away unless you want a draft, asks only for what it can't work out, and assigns new tickets to you.
- Titles read `<type>: <Summary>`; on Jira, just the summary, the type becoming the work item type.
- A feature has Description, Why and Acceptance criteria; a bug Description, Steps to reproduce, Expected, Actual and Acceptance criteria; a task matches a feature. Jira gets no checkboxes.
- Filing, it reads the project's three latest tickets of that kind and follows their shape when they share one.
- Nothing it writes names causes, code, files or fixes, even when you do.
- Before filing, it searches the project's open and closed tickets: an open one about the same problem gets your case as a comment instead; a closed or only related one gets linked. Tickets the request names never count.
- Links are the tracker's own where it has them, else a line ending the body, like `Related: #47`. A parent's children always get their parent; other links and labels only when asked.
- Edits change only what you named, one ticket per write, never through a query; it deletes nothing.
- The reply links each ticket it touched. With a vault, each ticket filed or linked goes on its feature's hub.

## Decisions

- **One template per kind**: Why: a bug needs steps and expected against actual; a feature needs its why.
- **The team's shape when its latest tickets share one**: Why: tickets read like the project's own.
- **What and why, never how**: Why: whoever picks it up chooses the fix.
- **Open and closed tickets count**: Why: a closed match is history worth linking; an open one may hold the work.
- **An open match gets a comment and nothing more**: Why: a duplicate costs more than a comment, and someone may be building on it.
- **Filing anyway after a refused comment or failed search**: Why: losing the report is worse than a possible duplicate.
- **Only filing and linking reach the vault**: Why: only they change which tickets make up a feature.

## Out of scope

- Searching before other writes, or in other projects; follow-ups on a match; install hints for a missing CLI.

## Questions

- Over 600 words before. Cut it? → Yes, with the lean-skills request.
