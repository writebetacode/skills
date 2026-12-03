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
- [GitLab CLI](https://gitlab.com/gitlab-org/cli/-/blob/main/docs/installation_options.md) (`glab`) 1.115 or later for GitLab merge requests, issues and releases. `review` needs 1.122 or later, and so do `build` and `daily` when they read review comments.
- [Atlassian CLI](https://developer.atlassian.com/cloud/acli/guides/install-acli/) (`acli`) for Jira work items.
- [jq](https://jqlang.org/download/), which `review` uses to build GitHub comments, `daily` uses to read your sessions, `setup` uses to let Claude into your knowledge vault, and the GitLab skills use to look up your username.
- [Node.js](https://nodejs.org/en/download) (`npx`), which the skills use to run markdownlint on the Markdown files they write, like specs, changelogs, plans, findings and review files. A file your repo commits follows the repo's own markdownlint config if it has one.
- [Obsidian](https://obsidian.md/download) 1.12 or later, only if you want the skills to use its command-line tool in your knowledge vault. The vault works as plain Markdown without it.

`/wbc:setup` checks which of these you have, whether you're logged in, and whether your git is new enough.

## How they fit together

Most work moves through the skills in this order, each one handing off to the next:

1. `ticket` files or finds the ticket for the work.
2. `research` finds out what you need to know first, or why something's broken.
3. `plan` agrees on specs with you, then splits the work into tickets, one per pull request, and tasks, one per commit.
4. `build` builds the tasks test-first into pull requests and gets them through CI and review.
5. `review` reviews the pull requests other people write.
6. `release` ships a version.

A small fix with nothing left to decide can go straight to `build`, and anything `build` isn't sure about goes back to `plan`. `daily` wraps around the rest: in the morning its standup lists what's waiting on you, with the skill that starts each item, and at the end of the day its EOD says what got done and what's left. `vault` keeps what any session works out in your knowledge vault, if you have one (`setup` builds it), so later work starts from it. `branch`, `commit` and `pr` are the git steps the others use, and you can run them on their own too. `same-page` is how skills like `plan`, `setup` and `daily` settle things with you, one question at a time, and `voice` is how every skill sounds: everything they say to you or write for people goes through it, so it reads like one warm teammate wrote it.

## What waits for you

Nothing is committed, pushed, posted or merged until you say so:

- `build` stops after each task for you to look it over, and commits only when you say go. It asks before opening pull requests, and pushes or posts replies only after another go. It never merges.
- `build` starts on a plan only once you've approved its specs.
- `review` writes its findings to a file you can edit, and posts only when you say "post it". Then it also thanks the author on each of your threads they fixed, and resolves it. Once the PR merges or closes, it removes its worktrees and files the review away under merged or closed, never deleting it.
- `research` changes nothing in your checkout. Its experiments run in throwaway worktrees.
- `setup` shows you every change first, and writes only once you confirm.
- `daily` only reads, apart from the day's note in your vault or your notes file, the review files it refreshes, or files away with their worktrees once their PRs merge or close, and the to-dos it saves or closes in your vault. It never posts, merges or moves a ticket.
- `vault` saves to your knowledge vault without asking, since it never deletes a note or changes your words. `/wbc:vault tidy` runs only when you ask, and asks before it changes a note you wrote.

`ticket`, `commit`, `pr` and `release` act as soon as you ask them to, since asking is your go. If you'd like to see a ticket before it's filed, ask `ticket` for a draft. Claude never starts `setup`, `daily` or `release` on its own.

Plans, findings and review files stay on your machine in `.ai/` in the repo's main folder, ignored by git and shared by every worktree. From a worktree session, Claude writes them with shell commands, which may ask for your permission. With a knowledge vault they go there instead, and while a repo's `.ai/` still holds some, the skills that need them stop and point you to `/wbc:setup` to move them in.

---

## Setup, daily and vault skills

### wbc:setup

Run it when you install the plugin, and again when you start on another repo. It checks the CLIs and logins the skills need, works out which of your repos depend on each other, suggests debug tools for each, and sets up `daily`'s sources, writing nothing until you confirm.

If you want a knowledge vault, it builds one in a folder you pick, with the plugin's folders, guide and templates and a note for each repo, and walks you through turning on Obsidian's command-line tool if you use it. It adds a short `## Vault` section to your global `~/.claude/CLAUDE.md` so every session knows where the vault is, drops `daily`'s `Notes:` line there since the standup and EOD then go into the vault's day notes, and offers a change to your Claude Code settings so writing there doesn't ask each time. Already keep notes in a vault? It ports them into a new one in the plugin's layout and leaves your old vault as it was: day notes come over as they are, a note about a repo, feature, topic, tool or person becomes that note with your words kept, and each item of a to-do list becomes a note of its own. It asks about anything it can't place, and about a note on someone that holds more than work facts, and shows you the whole plan before it copies anything. Run it again and it checks the vault: it adds any folder, template or repo note that's missing, never overwrites a template you changed, tells you where your vault's guide differs from the plugin's layout, and leaves folders you added alone.

When it sets up a vault, and on every rerun, it moves each repo's plans, research and reviews out of `.ai/` and into the vault, showing you every move first, with each review filed under active, merged or closed by its PR's state. Ask it to turn the vault off and it moves your open plans and active reviews back to each repo's `.ai/`, leaving finished records, hubs and to-dos in the vault.

With a vault, it also asks which tools you use (logs, traces, databases, chat, trackers and the like), finds the best way in to each from what's installed, connected or set in your environment, and checks it with a read-only call. Each tool gets a note in the vault saying how agents reach it, how to log in, which secrets it needs (by name, never the value), what it holds and a quick check, plus one line in `CLAUDE.md` pointing to that note. A debug tool it already found for a repo isn't asked about again: it gets a note like the rest, and its line under the repo's debug tools points there, keeping any rule you wrote in it. When a `CLAUDE.md` already has a section about a tool, it offers to move how to reach it into that note, one section at a time, and leaves your rules for it (what Claude must never write, run or post with it) where they are. It never edits a repo's committed `CLAUDE.md`: it copies how to reach the tool into the note and tells you which lines are yours to trim and which rules to keep.

### wbc:daily

Use it to start your day knowing what's waiting on you, and to end it with a write-up you don't have to write. `/wbc:daily standup` gathers your reviews in the order they need to merge (running `review` on each still active, so one with new commits gets a fresh look and one whose PR merged or closed is filed away), replies owed (naming but leaving out any on a thread quiet for over two weeks), failing CI, dependency update PRs, tickets and your vault's open to-dos into yesterday, today and blockers, and `/wbc:daily eod` turns the day's records in your vault, sessions and commits into what's done, what's still to do and what's blocked, saving your unfinished work that has no PR or ticket as to-dos in your vault and closing the ones the day finished.

To choose your sources and notes file, run `/wbc:setup`, or add this to your global `~/.claude/CLAUDE.md` (`{date}` becomes the day, like `2026-10-13`):

```md
## Daily
- Notes: ~/notes/{date}.md, under `## Claude`
- GitHub
- Jira
- Slack: Slack connector; DMs and mentions in #shop-dev
```

With a knowledge vault, leave out the `Notes:` line: the standup and EOD go into that day's note in your vault, made from its daily template, which in Obsidian lists the day's records and open to-dos by itself.

### wbc:vault

Use it to keep what a session works out, so the next one starts from it instead of finding it all again. Once you have a knowledge vault, a folder of Markdown notes built for Obsidian, Claude saves causes, decisions and how things work there without being asked, onto a short note for each repo, feature, topic or person that links the record each claim came from, keeps each to-do you add as its own note until you say it's done, and looks there first, trusting a note about code only while that code hasn't changed since it was checked, and `/wbc:vault tidy` looks the whole vault over for broken links, notes with no links in or out, two hubs for one thing, tags spelled two ways, and hubs that are stale or that a newer record contradicts.

---

## Git skills

### wbc:branch

Use it to start new work from the latest default branch, with a name your team can read at a glance, like `feat/abc-123-login-lockout`. It can stack on another branch instead, and it never stashes or throws away your changes.

### wbc:commit

Use it so your history explains why things changed, without you writing the message. It commits what you've staged, or what the session just changed when nothing is staged, as a conventional commit tagged with the ticket from your branch name.

### wbc:pr

Use it to open, update or merge a pull request (or GitLab merge request) without hand-writing the title and description. It matches your repo's title style and template, and handles drafts and stacked PRs that have to merge in order.

### wbc:release

Use it to ship a version without putting the changelog together by hand. One run of `/wbc:release` works out the next version from your commits (or takes the one you name, like `/wbc:release patch`), writes the changelog in the shape yours already has, bumps your version files, then merges, tags and publishes it, picking up where it left off if anything stops it.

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

With a vault, `setup` gives each of these a note there saying how to reach it, and the line points to that note; a tool several repos share gets its line in your global `~/.claude/CLAUDE.md` instead. `research` reads that note before it uses the tool.

### wbc:plan

Use it before anything bigger than a quick fix, so you and Claude agree on what you're building before any code exists. It talks the request through with you and keeps it as agreed, starts from what your knowledge vault already knows, if you have one, writes a short spec for each area it touches, and once you approve them, splits the work into tickets (one per pull request) and tasks (one per commit), linking the plan in the vault to its feature, its repos and the research it rests on.

### wbc:build

Use it to turn a plan, a bug's findings or a small change into tested, reviewed pull requests while you stay in charge of every commit. It builds one task at a time, tests first, has a fresh agent review each change and waits for your go before each commit or push, then gets the pull requests through CI and review, noting in your knowledge vault, if you have one, what shipped and in which pull request.

### wbc:review

Use it to review a pull request or merge request into a file you can edit before anything posts, opening with what the change is for, how well it fits your repo and whether to approve, or to review your own local changes right in the session. It reads the feature's note and its research in your knowledge vault first, if you have one, then traces every name the change touches, in this repo and your related ones, holds the change to its ticket, your specs, its own names and the patterns it follows, reviews each new push fresh, thanks the author for each fix, shares a large PR out by area among fresh agents, has a separate checker agent cut any finding that doesn't hold up, files the review away once the PR merges or closes, and in your vault links each review to its feature, plan and research, adding a line to the feature's note when the PR merges.

To have it check repos that depend on this one, run `/wbc:setup`, or list them yourself in the repo's `CLAUDE.md` or `CLAUDE.local.md` (`plan` and `research` read the same list):

```md
## Related repos
- acme/web (../web): imports `@acme/cart`; calls `/api/cart/*`
```

---

## Writing skills

### wbc:voice

Use it when text is for people, so it reads like a warm teammate wrote it rather than an AI. It drafts and rewords replies, notes and docs, explains terse output in plain words, and every other skill runs what it writes for people through it.

### wbc:prompt-writer

Use it to write or tighten a skill, agent, prompt or subagent brief so every line earns its place. It cuts what doesn't change what the agent does but keeps the reasons and context the agent needs, never drops one of your rules when tightening, and suggests a skill instead of a new agent unless the job needs a fresh context of its own.

### wbc:same-page

Use it so you and Claude agree on what you mean before work starts. It plays your request back with examples that would catch a misreading and asks one question at a time until you confirm; skills that settle things with you, like `plan`, `setup` and `daily`, ask through it.
