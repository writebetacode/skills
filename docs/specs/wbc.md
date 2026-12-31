# The wbc command

`wbc` is the one command the skills run for everything that comes out the same every time. It keeps track of where a skill's work stands and gives the next step, so the model doesn't have to. It answers what a skill asks about a repo, does the filing in your knowledge vault, and is the only thing that talks to GitHub, GitLab and Jira. The model still does everything that takes judgment: it writes the tests and the code, decides what a finding means, and says why a change was made.

It's for the skills, and you'd rarely run it yourself, though you can: asking it something never changes anything, so it's also a quick way to see where a plan has got to. This spec covers the command as a whole and how it keeps the place in a piece of work. What it does for a repo, a branch and the vault's files is the shared commands' spec to say, and code hosts and trackers have one of their own.

## Why it exists

A skill used to be a program written in prose. It described the whole job, and the model worked out from that where it was: which task came next, whether the tests had run, whether it was time to stop. Models do that well most of the time, and then skip a step without saying so. The skills had gathered reminders against it, and each one cost words in every run without closing the gap.

The skills had also been trimmed several times, until there was little left to cut. What was left to change was who keeps the place. Order and stops are the same every time, so a command can hold them, and a model that only ever sees its current step has fewer to lose.

Whether that works can't be argued, only counted. So `build` came first, as a trial: the old one and the new one ran the same long piece of work, and it moved to `wbc` because the new one skipped fewer steps: none in 12 runs, against 2 in 12, too few to rule out luck. Another skill hands over its order of steps on the same terms.

## One command, not a folder of scripts

Beside `wbc` the plugin used to carry a few dozen small shell scripts, some shared and some a single skill's. They did the mechanical work well, but nothing tested them, each had to dodge the differences between macOS and Linux, and once `wbc` arrived there were two ways to do one thing. A bug in one could hide for months: the vault check told people a linked note had no hub, because another script had sorted it as something else.

So they became part of `wbc`, each with tests, and the shell went. What stays in shell is the small launcher that finds Node, since nothing else can run before it, and the scaffolds of the eval cases, which never ship as part of a skill. The cost is that every skill now needs Node, where most could run without. It was taken because the Markdown the skills write already needed it for linting.

## Keeping the place

It works out where things stand from what's already there: the plan's own files, the branch, its commits and any uncommitted work. It keeps no second record of a plan, since two records can disagree, and the plan's files are ones you can read and correct yourself. So a new session, a compacted one or a different agent asks the same question and gets the same answer. Stopped halfway through the second of three tasks, the next session is told to carry on with the second, and which uncommitted work is already there. Stopped halfway through a rebase, it's told to finish that first, since nothing can be committed to the branch till then.

A small request with no plan has no files to read. It gets the same steps, with its place kept outside the repo and the vault, so it works for someone with no vault. Each checkout has places of its own, so two clones of one repo never touch each other's, and so has each branch, however alike two names are.

It gives one step at a time, with the files to read for it named. Handing over the whole list would put the model back in charge of the order. Naming the files matters because a step that moved out of a model's hands once took with it the reading it used to force. Finishing a task gives the next one without the rules and files they share, which that session has just gone by; asked where things stand, it gives them in full.

Each command it prints names its plan, its task and the folder to work in. A model that had picked one of two plans could otherwise lose the pick by the next step, and two sessions on one plan once had the second finish a task nobody had done.

## Several plans at once

More than one plan can be under way, and you say which one is meant. Named, a plan is simply carried on. Not named, with more than one that could be built, `wbc` lists them, each with how far it's got, how long ago it was touched and whether it holds uncommitted work, and the choice is yours. That holds even when the branch checked out belongs to one of them: guessing from the branch would build the wrong plan just when you came to start another. A plan still being written is named under the list, never offered.

Each PR of a plan is built in a checkout of its own, a git worktree, so two sessions can build two plans, or two AI tools two PRs of one plan, at the same moment without touching each other's files. A plan's PRs used to take turns in one worktree, which saved an install each. That ended when a plan could be shared, since one tool starting a PR would have switched the branch under the other. Each worktree is named after its branch, so you can tell which is which at a glance. Starting a second plan used to switch the branch under the first, and once carried one plan's uncommitted work into the other's commit. The worktrees sit in a folder inside the repo's main checkout that git ignores by itself. Outside it, an agent would have to ask before every edit, and in the folder Claude Code keeps for its own worktrees it might clear them away.

A branch that's already checked out somewhere is built where it is. That covers follow-up work, which belongs on its session's branch, and a session that already sits in a worktree of its own. A small request gets no worktree: it's short, and it's usually about what's in front of you.

A fresh worktree has only what git tracks. The files a repo says its worktrees need are copied in, never linked, since a link would let one session change another's. The command that installs the repo's dependencies is found once, kept with the plan, and run in each fresh worktree before the checks. A worktree goes when its branch has merged and nothing in it is uncommitted, and otherwise stays, with why.

What worktrees can't separate is what the checks themselves share, like a port or a database. A check that fails for that reason shows it.

## A plan shared between AI tools

Each PR in a plan can name the AI tool that builds it. `wbc` knows which one it's running in, and gives each only its own PRs. When the rest are another tool's, or wait on one of those, it says which tool to open and stops there. It never starts one: an agent that could would spend your plan with another company unasked, and you'd have two at work with only one in view. A PR you'd rather build here after all takes one changed line, which it names. A PR that names no tool, like those in older plans, is anyone's.

A plan also says which PRs need another's code. One that needs none can start straight away, from the point where the plan's specs were agreed, with none of the first PR's half-built work in it. One that does need another waits until the PR it stacks on is reviewed, and any other PR it needs is merged, and says what it's waiting for.

It shows that order whole whenever it's asked: each PR after the ones it needs, the branch it comes from, its tool, where it stands, and which can be built side by side. It's worked out from the plan's own files each time. The same list goes in the plan's note when the plan is approved, but without each PR's tool or where it stands, since those change and would be a second record. A plan that can't be put in order, because a PR needs a later one or one that isn't there, isn't approved.

Two tools finishing a step at the same second both have it recorded. When the plan changes while two PRs are being built, each takes in the new specs before its next task or review, so neither goes on building or reviewing the old version. `wbc` brings them over itself, with none of the other PR's code. A second change to the plan is written over the first, whichever PR that was made on, so neither is lost.

## What it won't let slide

A task isn't done until the tests written for it pass, run by `wbc` itself rather than taken on the model's word. Some tasks have none, like a version bump or a move that changes no behaviour, and then the model has to say so outright.

A PR isn't done until all of the repo's checks pass: its tests, its formatter and its linter, run once the review's fixes are in, or when it needed none. They used to run for every task, which cost the most on the PRs with the most tasks. When a test or a check fails, nothing is committed or ticked, the same step stays next, and the reply shows what failed and the end of what it said.

It doesn't guess what a repo's checks are. Every repo runs them its own way, and a guess that missed the linter would look like a pass. So the model finds them once at the start of a pull request. They run then, before anything has changed, and the same way again at its end. A check that already fails at the start stops it and comes to you, since a later failure wouldn't tell whose it is, and leaving it out quietly would hide that nothing guards the work. A check that rewrites files is refused, since what it rewrote at the end would be in no commit.

A repo can have no checks yet, or only a placeholder where its tests will go. Work can still start there, but only when the model says outright that there are none. Each task is then told so, and asked to hand over the repo's first check once it has written one.

A commit it makes follows the same format as `commit`'s, and holds only the files the model named. A message that breaks the format is refused, with what to fix. A commit hook is never bypassed: files a hook rewrites are taken in once, and a hook that still refuses stops the work with its own words. If a commit goes in unrecorded, it says so, and the same command again only records it.

It can't stop a model from going round it. Claude Code has hooks that could, and they were turned down: they work only there, and these skills have to work under any agent. So a promise like "nothing is pushed until you say so" is kept by the skill. What `wbc` does toward it is to make every step that others can see a command of its own, never a side effect of another one: finishing a task never pushes, and a merge is only ever a merge you can see in the command. Shipping a release does several, since `/wbc:release` is your go for them all.

## Working anywhere

It's a plain command with text in and text out, so any agent that can run a shell command can use it. When it can't do something, it says why and what to do about it, in words a skill can follow or pass on to you as they stand. A step ends with the exact command to run next, written so it works as it stands, whichever agent or helper runs it. Asked for help, for one command or all of them, it shows how they're used and counts that as an answer: agents ask for help first, and an error there reads as something broken.

It's written in TypeScript that Node runs as it is, with nothing to build or install beside it. A compiled program would have meant one for each kind of machine with every release. On a Node too old to run it, it says which version it needs and does nothing else.

To start faster, Node keeps what it made of `wbc`'s code under `~/.cache/wbc/node`. It's a copy, safe to delete, and where it can't be written only speed is lost. A cache folder you've set for Node yourself is used instead, and the checks and tools `wbc` starts aren't given it.

It has its own tests, since a bug in it could stop work that a model would have found its way around when the steps were prose. They run as someone with awkward settings of their own would, since on a machine with none, a command that trips over one passes every test and fails only in your work. Its bugs often came from working something out a second time, slightly differently. So each thing it asks or reads has one place in the code, which the checks hold where they can. The tools used to test and check it are held at exact versions, so they change only when someone means them to.

## What it leaves out

- Judgment. It never decides what to build, whether a test is a good one, which review findings to fix, or what's worth keeping in the vault.
- Knowing whether you've said go. It can't hear you, so the skills' stops stay in the skills.
- Seeing other sessions. No sign of one works under every agent, so the list says when a plan was last touched and leaves the rest to you.
- Tasks of one PR built side by side. They share a branch, so they'd collide. Splitting them further is an idea of its own, still to be decided.
