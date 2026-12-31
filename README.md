# writebetacode/skills

Claude Code skills for engineering productivity, each one small and built to do one job well.

## Install

```sh
claude plugin marketplace add writebetacode/skills
claude plugin install wbc@writebetacode
```

To use the skills in the Antigravity CLI (`agy`) too, copy the plugin over from Claude Code:

```sh
agy plugin import claude
```

Then run `/wbc:setup` in each tool. Invoke a skill as `/wbc:<skill>` in both.

To update, run `claude plugin update wbc@writebetacode`, then `agy plugin import claude --force` if you use `agy`. You only get a new copy when a release bumps the version, not on every commit.

## Requirements

You need [Git](https://git-scm.com/downloads) 2.38 or later, which `pr` and `build` use to tell when a branch's work has merged, squash merges included.

The skills work with GitHub, GitLab and Jira the same way, through each one's own CLI, so install only the ones you use:

- [GitHub CLI](https://github.com/cli/cli#installation) (`gh`) for GitHub pull requests, issues and releases.
- [GitLab CLI](https://gitlab.com/gitlab-org/cli/-/blob/main/docs/installation_options.md) (`glab`) 1.115 or later for GitLab merge requests and issues.
- [Atlassian CLI](https://developer.atlassian.com/cloud/acli/guides/install-acli/) (`acli`) for Jira work items.
- [Node.js](https://nodejs.org/en/download) 22.18 or later (on the 23 line, 23.6) for nearly every skill. It runs `wbc`, the command they share for whatever has to come out the same every time, like finding a repo's specs or cleaning up after a merge. Its `npx` also runs markdownlint on the Markdown the skills write. A file your repo commits follows the repo's own markdownlint config if it has one.
- [Obsidian](https://obsidian.md/download) 1.12 or later, only if you want the skills to use its command-line tool in your knowledge vault. The vault works as plain Markdown without it.

`/wbc:setup` checks which of these you have, whether you're logged in, and whether your git and Node are new enough.

## How they fit together

Most work moves through the skills in this order, each one handing off to the next:

1. `ticket` files or finds the ticket for the work.
2. `research` finds out what you need to know first, or why something's broken.
3. `plan` agrees on the request with you, then writes the specs, a ticket per pull request and a task per commit.
4. `build` builds each task with its tests, reviews each pull request, and gets it through CI and review. In a repo with no remote, it merges the branch locally instead. If the plan gives some of the work to another AI tool, you run `build` there too.
5. `review` reviews the pull requests other people write, and checks and fixes your own when you ask.
6. `release` ships a version.

A small fix with nothing left to decide can go straight to `build`, and anything `build` isn't sure about goes back to `plan`.

The rest work around those. `daily` starts and ends your day. `vault` keeps what any session works out, and `research`, `plan` and `review` look there before they read code. `commit` and `pr` are the git steps the others use (`release` does its own), and you can run them on their own too. `same-page` is how skills settle things with you, and `voice` is how every one of them sounds. `wbc` is a command that comes with the plugin: `build` asks it what's next, so a new session carries on where the last one stopped.

## What waits for you

Nothing is pushed, posted or merged until you say so, and asking for a review of your own change counts as saying so for its fixes and the comments they settle:

- `build` commits as it goes, then stops once per pull request for you to look it over. It asks before it opens one, and again before it pushes, replies to review comments and resolves the ones it fixed, and it never merges a pull request. With no remote, it asks before it merges into your local default branch.
- `plan` asks before it gives part of the work to another AI tool, and you open that tool yourself. No agent ever starts another one.
- `review` shows you each comment on someone else's change exactly as it would post, to keep, edit or withdraw, and posts only when you say "post it". On your own change it commits and pushes its fixes without asking again, updates the description, plan and ticket they change, and answers and resolves each teammate's thread it pushed a fix for. Any other reply still waits for you. Where the ticket and your description disagree, it asks you which is right. It shows you new wording for a comment that's already up, and the reason for taking back an approval, before either goes out.
- `setup` shows you every change first, and writes only once you confirm.
- `research` changes nothing in your checkout. Its experiments run in throwaway worktrees.
- `daily` only reads, apart from the day's note in your vault and filing away reviews whose pull requests have merged or closed.
- `vault` saves without asking, since it never deletes a note, loses a line or changes your words. `/wbc:vault tidy` runs only when you ask, and asks before it changes a note you wrote.

`ticket`, `commit`, `pr` and `release` act as soon as you ask, since asking is your go. The exception is wording: `pr` and `ticket` show you a rewrite of a comment that's already up before it goes out, and `pr` shows you a comment it wrote itself. If you'd like to see a ticket before it's filed, ask `ticket` for a draft. Claude never starts `setup`, `daily` or `release` on its own.

Plans, findings, reviews and day notes live in your knowledge vault, outside every repo, so every worktree and session sees them. Without a vault, the skills that keep them stop and point you to `/wbc:setup`, which builds one. A research question or a local review writes nothing, so it runs either way. So does a small change you hand straight to `build`, which keeps its place in `~/.local/state/wbc` until its branch is gone.

---

## Setup, daily and vault skills

### wbc:setup

Run it in each AI tool you use (Claude Code or the Antigravity CLI) when you install the plugin, and again when you start on another repo. It checks your CLIs and logins, links the repos that depend on each other, suggests debug tools, picks `daily`'s sources, builds your knowledge vault and notes there what the tool is good at, writing nothing until you confirm. It sets up only the tool it runs in, and offers what you've already set up in the other instead of asking again.

It also offers a line for the tool's global instructions that makes asking for a plan always mean `/wbc:plan`, and permission for the skills to merge, and to ship a release with its push and pull request, without the tool stopping to ask you again. In Claude Code it offers a status line showing your context, limits and spend, too, and turns off fork mode, so skills wait for the helpers they start.

### wbc:daily

Use it to start your day knowing what's waiting on you, and to end it with a write-up you don't have to write. `/wbc:daily standup` lists the reviews, replies, failing CI and tickets that need you, starting with what others are waiting on, and `/wbc:daily eod` turns the day's sessions and commits into what's done, still to do and blocked.

To choose your sources, run `/wbc:setup`, or add this to your AI tool's global instructions (`~/.claude/CLAUDE.md` in Claude Code, `~/.gemini/config/AGENTS.md` in the Antigravity CLI):

```md
## Daily
- GitHub
- Jira
- Slack: Slack connector; DMs and mentions in #shop-dev
```

Both go into that day's note in your vault, under `daily/<year>/<month>/`. Sessions count from each AI tool you've run `/wbc:setup` in.

### wbc:vault

Use it to keep what a session works out, so the next one starts from it instead of finding it all again. Claude saves causes, decisions and how things work there without being asked, in short notes per repo, feature, topic or person, along with your to-dos and ideas, and looks there first; `/wbc:vault tidy` finds broken links, duplicates and notes that have gone stale.

The vault is a folder of Markdown notes, built for Obsidian but fine without it. `/wbc:setup` makes it, with a guide to how it works. To have it work differently, write what you want under `## Your rules` at the guide's end, and the skills follow it. The rest of the guide is kept up to date for you when you rerun setup, which moves anything you've added there under Your rules. Its notes per repo and topic stay short enough to read: a line that's out of date moves, word for word, to a history note beside them.

---

## Git skills

### wbc:commit

Use it so your history explains why things changed, without you writing the message. It commits what you've staged, or what the session just changed when nothing is staged, as a conventional commit tagged with the ticket from your branch name.

### wbc:pr

Use it to open, update or merge a pull request (or GitLab merge request) without hand-writing the title and description, and for the small jobs around one: asking for reviewers, labelling it, commenting, rerunning failed checks, closing it, or finding one. It matches your repo's title style and template, and handles drafts and stacked PRs that have to merge in order. Merging one moves any PR stacked on it onto its base first, so your host doesn't close them along with the branch.

### wbc:release

Use it to ship a version without putting the changelog together by hand. One run of `/wbc:release` works out the next version from your commits (or takes the one you name, like `/wbc:release patch`), writes the new version's changelog section in its own format, with the commits grouped, bumps your version files, then opens its pull request, merges, tags and publishes it on GitHub. If a step fails, it stops and names the commands still to run.

---

## Plan, build and review skills

### wbc:ticket

Use it to file, find or update a GitHub, GitLab or Jira ticket, or fix a comment you left on one, without leaving your session. It checks for an existing ticket before filing, and writes each kind from a template that says what people see and why, never how to fix it.

### wbc:research

Use it when you need an answer before you decide, or need to know why something's broken. It answers with citations from the code, docs and web, tries things in a throwaway worktree when only trying will tell, and for a bug proves the cause and writes findings you can hand to `plan` or `build`.

To tell it which logs, error trackers and databases it can read when it's chasing a bug, run `/wbc:setup`, or list them in the repo's `CLAUDE.md` or `CLAUDE.local.md`:

```md
## Debug tools
- Logs: `kubectl logs -n shop deploy/api --since=24h`
- Errors: Sentry MCP, project `shop-api`
- Database: read-only replica via `psql $REPLICA_URL`
```

`setup` gives each of these a note in your vault saying how to reach it, and the line points to that note; a tool several repos share gets its line in your AI tool's global instructions instead. `research` reads that note before it uses the tool.

### wbc:plan

Use it before anything bigger than a quick fix, so you and Claude agree on what you're building before any code exists. It talks the request through with you, writes a spec for each area that keeps the intent behind it, splits the work into tasks that do what you asked and no more, and has a fresh agent check the whole plan, bringing you only what that check can't settle. It plans one pull request, and splits it only across repos, for another AI tool's part, or where that's easier on whoever reviews it. Several come listed in the order to do them, with the branch each one comes from, what it needs first and which can be built side by side.

The specs go straight onto a new branch of the plan's own in your repo, in a worktree beside your checkout, so there's one copy and nothing you have open moves. The rest of the plan goes in your vault, or in an idea's folder there if you ask, beside the notes it came from.

If you've set the skills up in more than one AI tool, `plan` asks whether to give another one a part it's clearly better at, like drawing a page's icons. That part becomes a pull request of its own, for you to build from that tool.

### wbc:build

Use it to turn a plan, a bug's findings or a small change into tested, reviewed pull requests while you stay in charge of what opens and pushes. Ask for a code change in plain words, even one line, and it starts by itself. It builds one task at a time, no more than you asked for, with a test for each thing it should do, seen to fail first when it's fixing or changing something, and runs only that task's tests before it commits. Once the last one is in, it has `review` look over the pull request, runs your repo's full checks once, stops for you to look it over too, then gets it through CI and review.

You can have several plans on the go. Each pull request is built in a worktree of its own, named after its branch, under `.worktrees/` in your repo, so your own branch and changes stay as they are, and two sessions can build two plans at once, or two AI tools one plan. Name the plan, or `build` shows you how far each has got and asks which. If your repo needs ignored files like `.env` in a new worktree, list them in a `.worktreeinclude` file and they're copied over.

When a plan is shared between AI tools, `build` takes only the pull requests meant for the one you're in, then tells you which tool to open for the rest. Pull requests that don't need each other's code can be built side by side, and one that does waits until that code is ready.

### wbc:review

Use it to review a pull request or merge request, or your own local changes, and hear only about problems worth raising, or have them fixed when the change is yours. One fresh agent reviews the change against its ticket and your specs, and proves each problem before you see it, usually by running a test. It also checks that new code follows the repo's own conventions and is no bigger or wordier than it needs to be. Each finding says how to see the problem for yourself and what happened. On someone else's change, you go through them one at a time before anything posts. On your own, it fixes them test-first, pushes to the branch if it's already on the remote, updates the pull request's description, the plan and the ticket where the fixes changed what they say, and answers and resolves the threads it fixed, leaving you only what needs your call. Say you want just the findings and it changes nothing. Once a review's posted, ask it to reword or delete a comment of yours, reopen a thread, or take back your approval or request for changes. After new pushes, ask again: it reads the whole change afresh, and raises what it missed the first time too.

To have it check repos that depend on this one, run `/wbc:setup`, or list them yourself in the repo's `CLAUDE.md` or `CLAUDE.local.md` (`plan` and `research` read the same list):

```md
## Related repos
- acme/web (../web): imports `@acme/cart`; calls `/api/cart/*`
```

---

## Writing skills

### wbc:voice

Use it when text is for people, so it reads like a warm teammate wrote it rather than an AI. Every other skill writes by it, and it starts by itself when you ask for a reply, note or doc to be drafted or reworded, or terse output explained in plain words.

### wbc:prompt-writer

Use it to write or tighten a skill, agent, prompt or subagent brief so every line earns its place. It says what must hold and why, and leaves the how to the model unless it would get it wrong. Tightening keeps every one of your rules and drops only what newer models no longer need, like "double-check your work", naming each line so you can put it back.

### wbc:same-page

Use it so you and Claude agree on what you mean before work starts. It plays your request back with examples that would catch a misreading, and asks one question at a time, a set of choices included, until you confirm.

---

## Evals

`evals/` holds cases that test what each skill is for, run as real requests with `claude plugin eval`. Each guards one promise you'd notice if it broke, like a review posting nothing until you say so. Change what a skill says, run its cases once the pull request is written, and a cut that lost something shows up before it ships.

One skill's cases, once each. If one slips, three runs of it on your text and on the default branch's:

```sh
evals/lib/suite.sh --tag review
evals/lib/suite.sh --runs 3 --case review-posts
evals/lib/suite.sh --runs 3 --case review-posts --old
```

Everything runs on Sonnet at medium effort. The whole suite is `evals/lib/suite.sh`, which takes about 4 minutes and costs about $13. It stops 10 minutes after its first run starts, or at $15: whatever's left then is named. It prints each case's passes and cost, and the traces of the runs that slipped. Each case builds its own throwaway repo with stand-ins for the CLIs, the git host and the vault, so it needs no network, vault or settings of yours, only [jq](https://jqlang.org/download/) to read the results.

How to write a case, and what to do when one slips, is in [evals/AGENTS.md](evals/AGENTS.md).
