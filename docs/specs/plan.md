# Plan

`plan` turns a request you've agreed on into everything `build` needs before any code exists: a spec for each area the change touches, a ticket for each pull request, and the tasks that make up each one. It's for anyone about to build something bigger than a quick fix, and for whoever picks the work up later.

Asking for a plan, in any words, means this skill, even where the tool it runs in has a plan mode. Where an app tells its sessions to keep plans in a place of its own, that takes a line `setup` offers for your global `CLAUDE.md`: no skill description held against it. Those plans skip the agreed request, the specs and the check, and `build` can't build from them.

It works with `research`, which finds out what the plan needs to know; the spec checker, which reads the finished plan in your place; `build`, which builds it and hands it back when something changes; `ticket`, when you want the tickets filed; and your knowledge vault, where the plan lives.

## Why it exists

Code written before you agree on what to build gets rewritten. A request read one way and built another costs a whole round of work, and a misunderstanding found in review costs more than one found in conversation. Planning first moves the disagreement to where it's cheap.

The second need is memory. The next person to change an area needs to know what it's for and why it's shaped the way it is, and by then the conversation where that was decided is gone. Without one place that holds the intent, a later change undoes a choice nobody remembered making. `plan` keeps that intent in one living spec per area, updated by every change, and keeps the checkable detail of each change in its tickets.

## How a plan comes together

It starts by agreeing the request with you. Before that it reads only what you handed it, like a ticket or a bug's findings: research done before you agree chases whichever reading it started with, and code read first tilts the playback toward how things work today. The agreed request is kept with the plan word for word, with who agreed it, when and how. Anything that changes it later is added with its date, so the plan never drifts from what you asked without a trace. A secret mentioned in it is kept by name and where it lives, never its value, since the plan sits in your vault.

Then it looks up what your vault already knows about the repos, features and topics involved, and hands that, with every question the specs and tasks raise, upgrades included, to a single `research` run. One run, because a plan's topics share most of what they read. A repo the request needs with no checkout it can find is asked about first, through `same-page`, a question of its own: left to it, every model tried asked in a plain list, or planned the repo blind. Findings you bring for a bug hold theirs already.

From there it settles which pull requests the work needs, then writes the specs, a ticket per pull request, and that pull request's tasks. The specs go straight onto the plan's branch in the repo, in a worktree made for the plan, so there's one copy and your own checkout isn't touched. The request, tickets and tasks live in a plan folder in your vault, outside every repo, so every worktree and session sees them. Asked to, it keeps that folder in an idea's folder there, beside the notes it came from. With no vault set, `plan` stops and points you to setup instead of keeping a second place to write.

The specs used to sit in the plan folder too, copied into the repo when building began, because work in a worktree could vanish with it. A commit outlives its worktree, and two copies kept losing one side's edits. They're committed once the plan is approved, one commit per repo, so the checker's fixes leave no trail.

When it's done, it tells you where everything is, the tickets in merge order, and that `build` comes next, by the plan's name. The plan's vault note lists each pull request's branch, so a later review of that pull request can find the plan behind it, and links the findings a bug's plan rests on.

## What a spec is

A spec is the context behind an area's intent, written for people in plain words. An area is a domain the code serves, like a skill here or payments in a shop, and its spec is named for it, never for the plan or change that last touched it. Someone new to the area, months later, with none of the conversation, research or tickets, should be able to read it and change the area without undoing what it's for.

So a spec says what the area is and does, for whom, and which areas and people it works with. It says why the area exists: the need, who has it, and what it costs without it. It gives the choices that shape the area, each with its reason and what it was chosen over, so a later change doesn't undo one without knowing. When a bug's cause was proven, that cause is the reason for whatever choice it shaped. And it states the promises the area keeps whatever the implementation, like "nothing posts until you say so", along with what it deliberately leaves out and why. The writer picks the headings, writes in prose, and takes as long as the intent needs, up to a five-to-ten-minute read.

A spec holds no acceptance criteria, no account of how it's built, and no links or ticket keys. Criteria belong to one change: they live in its ticket, where they're checked, and in a spec they repeated what tickets, tests and pull requests already carried. How it's built changes with every refactor and buries the intent a reader came for, so it goes in tasks and the code. Links and ticket keys rot, and a spec has to stand on its own. A spec says "a locked-out user sees when they can try again, so they stop guessing and calling support", never which service stores the lock time where.

Earlier shapes fell short: scenarios with a design section drifted into implementation, lists of behaviours read as tests, and fixed sections under about 600 words left no room for why. This one keeps a readable length and spends it on reasons.

There's one spec per area, in the folder the repo already keeps its specs in, named the way its specs are, since a second home beside the repo's own would split an area in two. A plan writes a spec for each area the change touches, and for any other area whose spec the change would make untrue. It finds the file that specifies an area even when the repo dates its specs or writes one per change, updating the newest and reading the older ones as sources; assuming one undated file per area would leave a stray file beside the one that matters.

Each spec is edited in place, from the version on the branch the plan starts from. When someone changes the same spec on the base branch before building starts, `build` hands the plan back instead of merging the two unseen. All of a repo's specs go on its first pull request's branch, and the later ones build on that. An existing spec in an older shape is rewritten into this one when its area next changes, keeping its intent and dropping the rest. A choice the change overturns is replaced by the new one, with its reason. One it keeps whose reason nobody wrote down stays as written, never asked about. A new area's spec covers only what this change defines.

A question only you can answer sits at the end of the spec as an open line, with the assumption the plan is working from, until it's settled. Once it is, the answer moves into the text and the line goes.

Asked to keep the specs out of the repo, it leaves them in the plan folder and commits nothing.

## Tickets and tasks

Each pull request gets one ticket and one tasks file, numbered in merge order. A pull request here is one branch in one repo that works and ships alone; a change that spans repos, specs included, gets one per repo, each naming the others it ships with. A repo with no remote gets one branch, however many tasks: nobody reviews a PR there, so splitting the work, which once made a stack of six, only adds merges. The ticket says what the pull request adds or fixes and why users care, never how, in the shape your tracker's recent tickets share or else the standard templates, so filing it needs no rewrite. With its own what, why and criteria, each can be reviewed commit by commit.

Acceptance criteria live in tickets, drawn from the agreed request: one for each behaviour the change adds, alters or removes, each in exactly one ticket. They're held to the specs' intent and promises, so a criterion that would meet the request by breaking something a spec promises is a clash to settle before anything's built. Drawing criteria from the request keeps what you asked for as the measure of done, and the specs as the measure of what must still hold.

Where nothing can fail first, a ticket uses one of a few fixed criteria word for word: for a pull request that ships only specs, for a change with no behaviour change, and for a dependency bump. `build` writes a failing test before each criterion's code, and the fixed wording tells it no such test is possible. When one pull request has several no-behaviour tasks, each fixed criterion starts with what it covers, since a criterion sits under exactly one task; a lone one keeps the plain wording, so tickets already written stay valid.

Tasks are the how, kept short, reusing what the repo already has and following the way it does things now. Each task is one commit. Each of the ticket's criteria sits under exactly one task, and every task holds at least one. There's never a tests-only or code-only task, because `build` writes each criterion's test and its code together in one commit. A pull request stacks on an earlier one only when it needs that code or the specs on it.

A dependency the change needs newer becomes its own task, first in the pull request that needs it, with the fixed bump criterion plus a tested one for each breaking change. One whose breaking changes reach code the change doesn't touch gets its own pull request, merged first. Unrelated bumps never ride along. Features used to get built on old versions when a newer one already had what they needed, which is why research checks for this. Upgrades never appear in a spec, which describes an area whatever versions you pick.

## The checker stands in for your approval

You agree the request up front. After that, `plan` never asks you to approve research, specs, tickets or tasks, and never walks you through the specs. A careful read had mostly confirmed them already.

Once everything is written, a fresh spec checker reads the whole plan once, against the rules for each kind of file, the repos it touches and their other specs. It sees none of the conversation and is never a copy of the planning session, since a reader who heard what was meant fills the gaps unnoticed.

`plan` fixes the findings it agrees with. Each finding it disagrees with, and each open question in the specs, it settles from the request, the research or the code where it can, and brings you only what none of those answers, one question at a time through `same-page`, never as a list. It doesn't rerun the checker on its fixes: it checks those itself, and a second pass mostly cost time. Once nothing's open, the plan is approved, which commits its specs, and `build` won't start on one that isn't. The approval is a line in the plan itself, since a plan over two repos has two commits and neither speaks for the whole.

## Changing a plan

A plan left unfinished carries on at its first step not done. A change to a finished plan, whether you ask for it or `build` hands it back, goes back through `plan`, because a change to a ticket's what, why or criteria, or to a spec, isn't something to decide in the middle of building. A change you ask for is added to the kept request. The plan stops counting as approved while it's being changed, so no other session builds it halfway. Its branch is brought up to date first, so work that landed meanwhile isn't lost. Only uncommitted tasks are rewritten. Committed ones stay as they were committed, and one the change contradicts gets a new task that reverses it, so the plan stays a true record of what was built. The revised plan is checked the same way a new one is. A ticket already filed that the change alters is named in the reply, and edited only if you ask.

## What it promises

- You agree what's being built before anything is written, and what only you can answer always reaches you.
- In your repos it writes only specs, only on the plan's own branch, and pushes nothing. Your checkout and its uncommitted work stay as they were. It runs no experiments.
- Every part of the request has an acceptance criterion, and every criterion traces back to the request or a spec, apart from the fixed ones.
- Each area has one spec that reads as today's truth and holds the area's intent, never criteria or implementation.
- A spec someone else changed on the base branch is never overwritten or merged unseen.
- Nothing goes to your tracker unless you ask. When you do, each ticket is filed as written, under the plan's parent ticket if it has one.

## What it leaves out

It doesn't track down causes or try things out: that's `research`'s job. When you bring a bug's findings, the plan builds on them; a bug with none goes to `research` first, so the fix is planned at the proven cause rather than wherever the symptom shows. It doesn't spec an area as it stands with no change to it, or plan an upgrade on its own; both were paths nobody took, and an upgrade too big for one pull request is one you'd rather work out yourself. It doesn't group plans into epics, since a plan per feature does the same with one less layer to track.
