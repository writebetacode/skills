# writebetacode/skills

Claude Code skills for engineering productivity, each one small and built to do one job well.

## Install

```sh
claude plugin marketplace add writebetacode/skills
claude plugin install wbc@writebetacode
```

Invoke a skill as `/wbc:<skill>`.

To update, run `claude plugin update wbc@writebetacode`. You only get a new copy when a release bumps the version, not on every commit.

## Requirements

You need [Git](https://git-scm.com/downloads) 2.38 or later, which `pr` and `build` use to tell when a branch's work has merged, squash merges included.

Each skill calls the CLI for the host it's working with, so install only the ones you use:

- [GitHub CLI](https://github.com/cli/cli#installation) (`gh`) for GitHub pull requests, issues and releases.
- [GitLab CLI](https://gitlab.com/gitlab-org/cli/-/blob/main/docs/installation_options.md) (`glab`) 1.115 or later for GitLab merge requests and issues. `review` needs 1.122 or later, and so do `build` and `daily` when they read review comments.
- [Atlassian CLI](https://developer.atlassian.com/cloud/acli/guides/install-acli/) (`acli`) for Jira work items.
- [jq](https://jqlang.org/download/), which `review` uses to build GitHub comments, `daily` uses to read your sessions and pull requests, `release` uses to set the version in JSON manifests, `setup` uses to let Claude into your knowledge vault and to change your Claude Code settings, and the GitLab skills use to look up your username.
- [Node.js](https://nodejs.org/en/download) (`npx`), which the skills use to run markdownlint on the Markdown files they write, like specs, changelogs, plans and findings. A file your repo commits follows the repo's own markdownlint config if it has one.
- [Obsidian](https://obsidian.md/download) 1.12 or later, only if you want the skills to use its command-line tool in your knowledge vault. The vault works as plain Markdown without it.

`/wbc:setup` checks which of these you have, whether you're logged in, and whether your git is new enough.

## How they fit together

Most work moves through the skills in this order, each one handing off to the next:

1. `ticket` files or finds the ticket for the work.
2. `research` finds out what you need to know first, or why something's broken.
3. `plan` agrees on the request with you, writes specs, then splits the work into tickets, one per pull request, and tasks, one per commit, and has a fresh checker read it all once.
4. `build` builds the tasks test-first into pull requests, reviews each one once its last task is built, and gets them through CI and review.
5. `review` reviews the pull requests other people write.
6. `release` ships a version.

A small fix with nothing left to decide can go straight to `build`, and anything `build` isn't sure about goes back to `plan`. `daily` wraps around the rest: in the morning its standup lists what's waiting on you, with the skill that starts each item, and at the end of the day its EOD says what got done and what's left. `vault` keeps what any session works out in your knowledge vault (`setup` builds it), and `research`, `plan` and `review` look there before they read code, so later work starts from what earlier work found. `commit` and `pr` are the git steps the others use, and you can run them on their own too; new branches come from a shared script, cut from the latest default branch, or from the earlier pull request's branch when one builds on another. `same-page` is how skills like `plan` and `setup` settle things with you, one question at a time, and `voice` is how every skill sounds: everything they say to you or write for people goes through it, so it reads like one warm teammate wrote it.

## What waits for you

Nothing is pushed, posted or merged until you say so:

- `build` commits each task as soon as its tests pass, on the pull request's branch, and stops once per pull request, after its one fresh review, for you to look over the whole of it, review fixes included. It asks before opening pull requests, and pushes or posts replies only after another go. It never merges a pull request. A repo with no remote has none, so there it asks to merge the branch into your local default branch instead, and stops if that branch has moved on.
- `build` starts on a plan only once its specs are approved: the spec checker has read the whole plan, and anything it raised that only you can answer is settled.
- `review` walks you through each finding one at a time, with why it matters and the comment exactly as it would post, so you can keep, edit or withdraw it, and posts only when you say "post it", resolving each of your threads the code has since fixed. Once the PR merges or closes, it removes its worktree and files the review away under merged or closed, never deleting it.
- `research` changes nothing in your checkout. Its experiments run in throwaway worktrees.
- `setup` shows you every change first, and writes only once you confirm.
- `daily` only reads, apart from two things: the day's note in your vault (filing day notes into year and month folders as it goes), and the review files whose PRs merged or closed, which it files away with their worktree. It never runs a review, posts, merges or moves a ticket.
- `vault` saves to your knowledge vault without asking, whichever skill hands it something to keep, since it never deletes a note or changes your words. `/wbc:vault tidy` runs only when you ask, and asks before it changes a note you wrote or makes a hub for a link that leads nowhere, which a deleted idea may have left.

`ticket`, `commit`, `pr` and `release` act as soon as you ask them to, since asking is your go. If you'd like to see a ticket before it's filed, ask `ticket` for a draft. Claude never starts `setup`, `daily` or `release` on its own.

Plans, findings, review files and day notes live in your knowledge vault, outside every repo, so every worktree and session sees them. The skills that keep them need one: without it they stop and point you to `/wbc:setup`, which builds it. A research question or a local review writes nothing, so it runs either way.

---

## Setup, daily and vault skills

### wbc:setup

Run it when you install the plugin, and again when you start on another repo. It checks the CLIs and logins the skills need, works out which of your repos depend on each other, suggests debug tools for each and sets up `daily`'s sources, builds the knowledge vault the skills keep their records in, walks you through Obsidian's command-line tool, gives each tool you use a note on how agents reach it, turns off Claude Code's fork mode so skills wait for the helpers they start instead of dropping the steps after them, offers a status line showing your context, limits and spend, and checks it all again on each rerun, adding any kind of note the plugin has gained since, writing nothing until you confirm.

### wbc:daily

Use it to start your day knowing what's waiting on you, and to end it with a write-up you don't have to write. `/wbc:daily standup` gathers the reviews waiting on you, oldest first (requests, and PRs you reviewed that have new pushes, each with the `/wbc:review` line to start it in a session of its own), replies owed, failing CI, dependency update PRs and tickets into yesterday, today and blockers, and writes it straight away; ask for changes after. Yesterday and today put what others are waiting on you for under For others, ahead of your own work under Mine, each of your tickets with its PRs listed under it, and the replies you owe on a PR under that PR. With Slack as a source, the threads about each PR or ticket show under it too, linked at their first message, so you can click through and add your emoji. Each reply owed shows the day it was first listed, like "(since Dec 2)", and ages out 21 weekdays later; the first standup after that names it once. It also files away the review of each PR that merged or closed. `/wbc:daily eod` turns the day's records in your vault, sessions and commits into what's done, what's still to do and what's blocked, done and still to do split the same way.

To choose your sources, run `/wbc:setup`, or add this to your global `~/.claude/CLAUDE.md`:

```md
## Daily
- GitHub
- Jira
- Slack: Slack connector; DMs and mentions in #shop-dev
```

The standup and EOD go into that day's note in your vault, made from its daily template, which in Obsidian lists the day's records by itself. Day notes sit in `daily/<year>/<month>/`, and once a year is over its notes move to `daily/past-years/`, so the folder stays short.

### wbc:vault

Use it to keep what a session works out, so the next one starts from it instead of finding it all again. Once you have a knowledge vault, a folder of Markdown notes built for Obsidian, Claude saves causes, decisions and how things work there without being asked, onto a short note for each repo, feature, topic or person that links the record each claim came from, keeps each longer-term to-do you add as its own note until you say it's done, keeps each idea in a folder of its own until you build, drop or delete it, and looks there first, handing what it finds over as leads that get checked against the code before anything relies on them, and `/wbc:vault tidy` looks the whole vault over for broken links, notes with no links in or out, two hubs for one thing, tags spelled two ways, and hubs that are stale or that a newer record contradicts.

---

## Git skills

### wbc:commit

Use it so your history explains why things changed, without you writing the message. It commits what you've staged, or what the session just changed when nothing is staged, as a conventional commit tagged with the ticket from your branch name.

### wbc:pr

Use it to open, update or merge a pull request (or GitLab merge request) without hand-writing the title and description. It matches your repo's title style and template, and handles drafts and stacked PRs that have to merge in order.

### wbc:release

Use it to ship a version without putting the changelog together by hand. One run of `/wbc:release` works out the next version from your commits (or takes the one you name, like `/wbc:release patch`), writes the new version's changelog section in its own format, with the commits grouped, bumps your version files, then merges, tags and publishes it on GitHub.

---

## Plan, build and review skills

### wbc:ticket

Use it to file, find or update a GitHub, GitLab or Jira ticket without leaving your session. It checks for an existing ticket before filing, writes each kind from its own template that says what people see and why but never how to fix it, and adds each ticket it files or links to its feature's note in your knowledge vault, if you have one.

### wbc:research

Use it when you need an answer before you decide, or need to know why something's broken. It starts from what your knowledge vault already knows, if you have one, then answers with citations from the code, docs and web, tries things in a throwaway worktree when only trying will tell, for a bug proves the cause and writes findings you can hand to `plan` or `build`, and saves what's worth keeping to the vault.

To tell it which logs, error trackers and databases it can read when it's chasing a bug, run `/wbc:setup`, or list them in the repo's `CLAUDE.md` or `CLAUDE.local.md`:

```md
## Debug tools
- Logs: `kubectl logs -n shop deploy/api --since=24h`
- Errors: Sentry MCP, project `shop-api`
- Database: read-only replica via `psql $REPLICA_URL`
```

`setup` gives each of these a note in your vault saying how to reach it, and the line points to that note; a tool several repos share gets its line in your global `~/.claude/CLAUDE.md` instead. `research` reads that note before it uses the tool.

### wbc:plan

Use it before anything bigger than a quick fix, so you and Claude agree on what you're building before any code exists. It talks the request through with you and keeps it as agreed, starts from what your knowledge vault already knows, writes a spec for each area it touches that keeps the intent behind it (what it is, why it exists, the choices behind it and the promises it keeps) so someone new to it months later can pick it up, splits the work into tickets (one per pull request, each with its acceptance criteria) and tasks (one per commit), and has a fresh agent check the whole plan once in place of your approval, bringing you only what that check can't settle, linking the plan in the vault to its feature, its repos and the research it rests on. Ask, and it keeps the plan in an idea's folder, beside the notes it came from.

### wbc:build

Use it to turn a plan, a bug's findings or a small change into tested, reviewed pull requests while you stay in charge of what opens and pushes. It builds one task at a time, tests first, committing each as it passes, has `review` look over each pull request once its last task is built, then stops once for you to look the whole pull request over, waits for your go before it opens or pushes, then gets the pull requests through CI and review. With no remote, it merges the branch locally on your go instead.

### wbc:review

Use it to review a pull request or merge request, then go through its findings one at a time before anything posts, opening with what the change is for, how well it fits your repo and whether to approve, or to review your own local changes. A fresh agent drafts every review, re-reviews included, from a short set of rules and never sees earlier findings, so your session keeps only the findings and old ones can't steer a new look. It reads the feature's note and its research in your knowledge vault first, if you have one, follows every name the change touches into this repo and your related ones, and holds the change to its ticket, your specs, its own names and the patterns it follows, deciding for itself how deep to go and whether to split a large change. It raises only problems it can trace to what goes wrong, never a nit or a guess. A second fresh agent proves every finding before it's kept, running it in a throwaway worktree where that settles it, and every finding it can't disprove stays (with a sentence on why when one might not be worth raising, so the call to withdraw stays yours). It flags changes nobody asked for, like a reformatted doc, files the review away once the PR merges or closes, and in your vault links each review to its feature, plan and research.

To have it check repos that depend on this one, run `/wbc:setup`, or list them yourself in the repo's `CLAUDE.md` or `CLAUDE.local.md` (`plan` and `research` read the same list):

```md
## Related repos
- acme/web (../web): imports `@acme/cart`; calls `/api/cart/*`
```

---

## Writing skills

### wbc:voice

Use it when text is for people, so it reads like a warm teammate wrote it rather than an AI. It's a short recipe for how good text reads, not a check after the fact: every other skill writes what people read by it, and you can ask it to draft or reword replies, notes and docs, or explain terse output in plain words.

### wbc:prompt-writer

Use it to write or tighten a skill, agent, prompt or subagent brief so every line earns its place. It says what must hold and why, leaving the how to the model unless it would get it wrong, and cuts what doesn't change what the agent does, but keeps the reasons and context the agent needs and never drops one of your rules when tightening. It suggests a skill instead of a new agent unless the job needs a fresh context of its own, and has each skill size the helper agents it starts by the job, without naming a model, so a quick lookup doesn't run on your top model at its highest effort.

### wbc:same-page

Use it so you and Claude agree on what you mean before work starts. It plays your request back with examples that would catch a misreading and asks one question at a time until you confirm; skills that settle things with you, like `plan` and `setup`, ask through it.

---

## Evals

`evals/` holds cases that test what each skill is for, run as real requests with `claude plugin eval`. Each guards one promise you'd notice if it broke: a review posts nothing until you say so, setup writes nothing until you confirm, a standup lists the review waiting on you. Change what a skill says, run its cases on the old text and the new, and a cut that lost something shows up before it ships.

Every case runs on Haiku, the cheapest model, so the suite stays fast and a skill that passes there runs anywhere. One skill's cases, three runs each, then the same on the default branch's text with your branch's cases:

```sh
evals/lib/suite.sh --tag review
evals/lib/suite.sh --tag review --old
```

The whole suite, about 5 minutes and well under a dollar: `evals/lib/suite.sh`. It prints each case's passes and cost, and the traces of the runs that slipped.

When a case slips on Haiku, read the trace of each run that slipped first: most slips come from the skill or the check, and they'd slip on any model. Only a trace showing the model misreading a clear instruction gets ramped: `evals/lib/ramp.sh <case>` reruns it on Sonnet (and on Opus with `--opus`, which costs a dollar or more a case) and says the smallest model it passes every time on. Holding higher up means the skill works on those models; slipping there too means the skill or the case needs work. To check a change, ramp the case on the old text too: `evals/lib/ramp.sh <case> --old`.

Each case builds its own throwaway repo, with stand-ins for `gh`, `glab`, `acli`, `npx`, the git host and the vault, so it needs no network, vault or settings of yours. Results go to `evals/results/`, which git ignores.
