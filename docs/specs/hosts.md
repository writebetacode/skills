# Code hosts and trackers

The skills work with pull requests, reviews, checks, tickets and releases without knowing whose they are. They ask `wbc`, which talks to GitHub, GitLab or Jira and gives every answer in the same shape. A merge request on GitLab and a pull request on GitHub come back as one kind of thing, and so do a Jira work item and a GitHub issue.

It's for every skill that reaches past your machine: `pr`, `review`, `build`, `ticket`, `daily` and `release`. What each of them does with an answer, and when it may write, is its own spec's to say.

## Why it exists

Each skill used to carry a table of commands per host: how to read a pull request on one, how to answer a thread on the other. There were eleven of them. A run loaded commands it never used, the same trap was written down in several places, and a model still got a flag wrong now and then. Adding a host, or moving off one, meant touching five skills.

The maintainer uses GitHub at home and GitLab and Jira at work, so none of them can go, and which ones matter can change with a job. With the hosts behind one set of commands, a host is one piece that can be written, tested or swapped without a skill noticing.

## What stays the same everywhere

A skill asks for what it wants in the plain words of the work: this pull request, its open threads, what's waiting on me. The differences are settled once, in the host's own piece. Where a host can't do something, the answer says so plainly instead of guessing: a state the host doesn't tell is unknown, never fine, and a list cut short by the host says there may be more.

A day is your own day, wherever you are. The hosts keep time in UTC, so what you did late on Tuesday would land on Wednesday for some and not for others. Jira alone counts days in the time zone your profile there names, so a wrong one shifts its days.

The host is worked out from where the repo's remote points, judged by its host name alone, since a repo's path can name another host. A repo with no remote is told apart from one on a host nobody recognizes: the first is local work, so there's nothing to ask, and for the second the skill asks you. A ticket's tracker comes from its key or link, since Jira is never a repo's remote.

Your own words still name them. You ask for a Jira ticket or a GitLab merge request, `daily`'s sources are the ones you list, and a skill's description keeps the names that make it the one that's picked.

## Going through the command-line tools

`wbc` calls `gh`, `glab` and `acli`, and doesn't use the hosts' own code libraries. Those tools already hold your logins, work accounts included, while a library needs a token that something would have to fetch, keep and renew. Only GitHub's library is official as well: the ones for GitLab and Jira are kept by volunteers, and any of them would be a package to install with a plugin that needs none. Where a tool's own commands fall short, its plain call to the host's web service does what a library would, with the login already there.

A tool that isn't logged in, or isn't installed, is said as that, with the command that fixes it, since each tool words it differently and a model once took one for the network being down. What a tool answers is read the same whatever you've set for it or your shell: a setting that forces colors once broke every read from GitHub.

## What it holds to

- A write is always a command of its own that says what it does, and prints what it sent and where. Nothing that reads, lists or finishes a task ever writes to a host, and what gathers your day has no way to: the part it reads through can only ask. A permission rule you set on merging or posting then has one plain name to match, since one written for the host's own tool no longer sees the call.
- It writes only what it was handed. It can't know whether you said go, so the skills keep their stops.
- A review goes out whole or says exactly what went. Replies go first, then the comments, and an approval or a request for changes last, so trying again after a failure never gives one twice. That holds when the host did it and its answer was lost: what's there is read before anything is sent again. GitLab drops a request for changes once a new comment of yours goes up, so there it's sent again with those. GitHub takes the comments on lines in a single piece. GitLab takes comments as private drafts and then publishes them, so drafts already waiting there stop the post before anything is sent, and drafts it made are taken back when one fails.
- Nothing posts twice: each entry is marked in the review file as it goes out. An answer to a general comment on GitHub, which gives it no thread, carries a hidden mark saying which comment it's for, so the same words can answer two.
- It resolves a thread someone else opened only on your own pull request, and only once you've had the last word there, so nobody's question is closed without an answer. Where a thread is too long for the host to hand over whole, that last word can't be seen, so it's left for you to resolve there. It reopens only one you opened or resolved.
- It changes or deletes a comment only when it's yours, whatever the host would let you do: a maintainer's login can rewrite anyone's words. A comment others have replied to isn't deleted until it's told to with that known. The hidden mark that ties a comment to its finding stays through an edit.
- An approval or a request for changes that's taken back is read back after, since who may do that, and whether it clears the block, differs by host and version. What still stands is said.
- A merge happens there and then or not at all, only with its checks passed, only at the commit that was checked, and with none of your commits left unpushed. The state is read back after, since a host can accept a merge and only queue it, or report an error, like a branch it couldn't delete, with the merge already in.
- Only the marked part of a pull request's description changes.
- A ticket is said to have moved only once it's read back as moved, since a tracker can take a move and not make it.
- Closing or reopening a pull request, or changing who's on it, is read back too.
- Tickets are changed one at a time, by key, and never deleted. A project, type or status a tracker rejects comes back to you, never a guess.

## How it's kept true

Each host is tested against saved answers in the shape the real tool gives, with made-up names, since work data can't go in a public repo. That shows `wbc` reads what it was given; only a real run shows the tool still gives it. GitHub gets that here every day. GitLab's and Jira's answers were written from their documentation, and the maintainer confirms them at work.

Every option and field `wbc` gives a host's tool is also looked up in that tool's own help each time the repo is checked. A new version that drops one fails there first, before it fails in your session.

## Covering everyday use

A skill may go to a host only through `wbc`, so what `wbc` can't do, a session can't do either. That held at first for what the skills themselves needed and no more, and a session asked to fix a posted comment gave up on `wbc` and typed the host's own command, with none of the promises here. So what `wbc` covers is what someone would want done to a pull request or a ticket on an ordinary day. What it leaves to the host's page is left out on purpose, and its skill's spec says so.

## What it leaves out

- Releases on GitLab, skipped until something released this way lives there.
- Chat and docs tools. They have no usable command line, so they're read through your connected tools.
- Pushing. That's git's, and it stays a plain command you can see.
- Closing a ticket when its work merges, since tickets go through steps like QA first.
