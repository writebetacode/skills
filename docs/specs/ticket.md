# Ticket

`ticket` files, finds and updates GitHub, GitLab and Jira tickets from your session, for you and other skills. Its tickets say what and why, never how, and it checks for the same problem before filing.

## Why

Filing by hand means leaving your session, the duplicate search is easy to skip, and a ticket that names a fix ties whoever picks it up to a guess.

## What

It works through `gh`, `glab` and `acli`, in the current repo or one you name. `plan` and `review` read tickets through it, and `plan` writes its own with its templates.

## Decisions

- **One template per kind**: Why: a bug needs steps and expected against actual; a feature needs its why.
- **The team's shape when its latest tickets share one**: Why: tickets read like the project's own.
- **What and why, never how**: Why: whoever picks it up chooses the fix.
- **Open and closed tickets count as matches**: Why: a closed match is history worth linking; an open one may hold the work.
- **An open match gets a comment and nothing more**: Why: a duplicate costs more than a comment, and someone may be building on it.
- **Filing anyway after a refused comment or failed search**: Why: losing the report is worse than a possible duplicate.
- **Only filing and linking reach the vault**: Why: only they change which tickets make up a feature.

## Acceptance criteria

- It picks the tracker from a Jira key, a link, a tracker you name or your branch's ticket, else asks once.
- Titles read `<type>: <Summary>`, or the summary alone on Jira; a feature has Description, Why and Acceptance criteria, a bug Description, Steps to reproduce, Expected, Actual and Acceptance criteria.
- Nothing it writes names causes, code, files or fixes, even when you do.
- Before filing, it searches open and closed tickets: an open match gets your case as a comment instead.
- Edits change only what you named, one ticket per write, and it deletes nothing.
- The reply links each ticket it touched, and each ticket filed or linked goes on its feature's hub.

## Out of scope

- Searching before other writes, or in other projects; follow-ups on a match; install hints for a missing CLI.
