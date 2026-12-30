# Plan

`plan` turns an agreed request into what `build` needs before any code exists: a spec per area touched, a ticket per pull request, and its tasks. It's for work bigger than a quick fix, and for whoever picks it up later.

Asking for a plan, in any words, means this skill, even where the tool it runs in has a plan mode. Where an app tells its sessions to keep plans in a place of its own, that takes a line `setup` offers for your global instructions: no skill description held against it. Those plans skip the agreed request, specs and check, and `build` can't build from them.

It works with `research`, which finds out what it needs to know; the spec checker, which reads the finished plan in your place; `build`, which builds it or hands it back; `ticket`, which files its tickets when you ask; and your knowledge vault, where it lives.

## Why it exists

Code written before you agree on what to build gets rewritten. A request read one way and built another costs a whole round of work, and a misunderstanding costs more found in review than in conversation. Planning first moves disagreement to where it's cheap.

The second need is memory. Whoever changes an area later needs to know what it's for and why it's shaped that way, or they undo a choice nobody remembered making. `plan` keeps that intent in one living spec per area, updated each time, and the checkable detail in its tickets.

## How a plan comes together

It starts by agreeing the request with you. Before that it reads only what you handed it, like a ticket or a bug's findings, plus what your set-up AI tools are good at: research done before you agree chases whichever reading it started with, and code read first tilts the playback toward how things work today. A bug is no exception, however clear it looks. The agreed request is kept with the plan word for word, with who agreed it, when and how. Later changes are added with their date, so the plan never drifts from what you asked without a trace. A secret mentioned in it is kept by name and where it lives, never its value, since the plan sits in your vault.

Then it looks up what your vault already knows about the repos, features and topics involved, and hands that, with every question the specs and tasks raise, upgrades included, to a single `research` run. One run, because a plan's topics share most of what they read. A repo the request needs with no checkout it can find is asked about first, through `same-page`, a question of its own: left to it, every model tried asked in a plain list, or planned the repo blind. Findings you bring for a bug hold theirs already.

From there it settles the pull requests, then writes the specs and each one's ticket and tasks. Specs go straight onto the plan's branch in its own worktree, so there's one copy and your checkout stays untouched; a session in a fresh worktree plans there, since it may not edit another. The request, tickets and tasks sit in a vault folder outside every repo, visible to every session (or in an idea's folder if asked). With no vault, `plan` stops and points to setup rather than keep a second place to write.

The specs used to sit in the plan folder too, copied into the repo when building began, and the two copies kept losing one side's edits. They're committed once the plan is approved, one commit per repo, so they outlive the worktree and the checker's fixes don't show.

When done, it says where everything sits, the pull requests in order, and that `build` comes next, by name. Its vault note holds the same order, branches included, so a later review finds the plan, and links any bug findings it rests on.

## Sharing the work between AI tools

AI tools differ in strengths, so before agreeing the request, `plan` reads all your vault says of the ones set up here, your own notes included, since one once went missing. Where another fits a part clearly better, like one that can make a page's icons, it asks through `same-page` whether to give it away. Where none does, it doesn't bring it up. Or just say which tool takes what.

A part given away is a pull request of its own, since tasks in one share a branch and two tools on it would collide. Every pull request names its tool, the one you're planning in unless you said otherwise, and which others it needs built first. The plan lists them in order, each linked to the ones it needs, with the branch it comes from and which can go side by side. With several tools at work, it shows you what to open next. You open the other tool and have it build the plan; no agent does.

## What a spec is

A spec is the context behind an area's intent, written for people in plain words. An area is a domain the code serves, like a skill here or payments in a shop, and its spec is named for it, never for the plan or change that last touched it. Someone new to the area, months later, with none of the conversation, research or tickets, should be able to read it and change the area without undoing what it's for.

So a spec says what the area is and does, for whom, and which areas and people it works with. It says why the area exists: the need, who has it, and what it costs without it. It gives the choices that shape the area, each with its reason and what it was chosen over, so none is undone unknowingly. When a bug's cause was proven, that cause is the reason for whatever choice it shaped. And it states the promises the area keeps whatever the implementation, like "nothing posts until you say so", along with what it deliberately leaves out and why. It's prose under headings the writer picks, up to a five-to-ten-minute read.

A spec holds no acceptance criteria, no account of how it's built, and no links or ticket keys. Criteria belong to one change and live in its ticket; in a spec they repeated what tickets, tests and pull requests already carried. How it's built changes with every refactor and buries the intent a reader came for, so it goes in tasks and the code. Links and ticket keys rot, and a spec has to stand on its own.

Earlier shapes fell short: scenarios with a design section drifted into implementation, lists of behaviours read as tests, and short fixed sections left no room for why.

There's one spec per area, in the folder the repo already keeps its specs in, named the way its specs are, since a second home beside the repo's own would split an area in two. A plan writes a spec for each area the change touches, and any other whose spec it would make untrue. When a repo dates its specs or writes one per change, it updates the newest and reads the older ones as sources; assuming one undated file per area would leave a stray one beside it.

Each spec is edited in place, from the version on the branch the plan starts from. When someone changes the same spec on the base branch before building starts, `build` hands the plan back instead of merging the two unseen. All of a repo's specs go on its first pull request's branch, and the later ones build on that. An existing spec in an older shape is rewritten into this one when its area next changes, keeping its intent and dropping the rest. A choice the change overturns is replaced by the new one, with its reason. One it keeps whose reason nobody wrote down stays as written, never asked about. A new area's spec covers only what this change defines.

A question only you can answer sits at the end of the spec as an open line, with the assumption the plan works from, until it's settled; then the answer moves into the text and the line goes.

Asked to keep the specs out of the repo, it leaves them in the plan folder and commits nothing.

## Tickets and tasks

Each pull request gets one ticket and one tasks file, numbered in merge order. The ticket says what the pull request adds or fixes and why users care, never how, in the shape your tracker's recent tickets share or else the standard templates, so filing it needs no rewrite.

A pull request here is one branch in one repo, and a plan is one of them unless splitting it earns its place. Three things do: the work spans repos, where each gets its own, specs included, naming the others it ships with; a part goes to another AI tool; or separate ones are easier on the reviewer, and each works and ships alone. A small piece never gets its own, even if it could ship alone. Plans used to split wherever they could, and each extra pull request brought its own review, checks and merge. In a repo with no remote nobody reviews one, so there only another tool's part is split off: splitting once made a stack of six.

Each acceptance criterion lives in one ticket: one per behaviour the agreed request asks to add, alter or remove. An edge case it never raised gets none, since each criterion costs code and a test, and plans kept thinking up their own. Criteria are held to the specs' intent and promises, so a criterion that would meet the request by breaking something a spec promises is a clash to settle before anything's built.

Where there's nothing to test, a ticket uses a fixed criterion word for word: for a pull request of only specs, no behaviour change, or a dependency bump. `build` writes a test for each criterion, and the fixed wording tells it none is possible. Where one pull request has several no-behaviour tasks, each fixed criterion starts with what it covers; a lone one stays plain, so tickets already written stay valid.

Tasks are the how, kept short: the smallest change that meets the criteria, reusing what the repo has, the way it does things now. Each task is one commit, holding at least one of the ticket's criteria, and each criterion sits under one task. There's never a tests-only or code-only task, because `build` writes each criterion's test and its code together in one commit. Nor does a task ask for a slow check: `build` runs those once, after the last. A pull request stacks on an earlier one only when it needs that code or the specs on it.

A dependency the change needs newer becomes its own task, first in the pull request that needs it, with the fixed bump criterion plus a tested one for each breaking change. One whose breaking changes reach code the change doesn't touch gets its own pull request, merged first. Unrelated bumps never ride along. Features used to get built on old versions when a newer one had what they needed, so research checks for this. Upgrades never appear in a spec, which describes an area whatever versions you pick.

## The checker stands in for your approval

Once you've agreed the request, `plan` never asks you to approve research, specs, tickets or tasks, or walks you through the specs: a careful read had mostly confirmed them already.

Once everything is written, a fresh spec checker reads the whole plan once, against the rules for each kind of file, the repos it touches and their other specs. It sees none of the conversation and is never a copy of the planning session, since a reader who heard what was meant fills the gaps unnoticed.

`plan` fixes the findings it agrees with. Each finding it disagrees with, and each open question in the specs, it settles from the request, the research or the code where it can, and brings you only what none of those answers, one question at a time through `same-page`. It checks its own fixes: a second pass mostly cost time. Once nothing's open, the plan is approved, which commits its specs, and `build` won't start on one that isn't. The approval is a line in the plan itself, since a plan over two repos has two commits and neither speaks for the whole.

## Changing a plan

A plan left unfinished carries on at its first step not done. A change to a finished plan, asked for or handed back by `build`, goes through `plan`, because a ticket's what, why or criteria isn't something to change mid-build. A spec is: `build` fixes one as it goes, and `review`, fixing your own change, corrects either. A change you ask for is added to the kept request. The plan stops counting as approved while it's being changed, so no other session builds it halfway. Its branch is brought up to date first, so work that landed meanwhile isn't lost. Only uncommitted tasks are rewritten: a committed one the change contradicts gets a new task that reverses it, so the plan stays a true record of what was built. It's checked as a new one is. A ticket already filed that the change alters is named in the reply, and edited only if you ask.

## What it promises

- You agree what's being built before anything is written, and what only you can answer always reaches you.
- In your repos it writes only specs, only on the plan's own branch, and pushes nothing. Your checkout and its uncommitted work stay as they were. It runs no experiments.
- Every part of the request has an acceptance criterion, and every criterion traces back to the request or a spec, apart from the fixed ones.
- Each area has one spec that reads as today's truth and holds the area's intent, never criteria or implementation.
- A spec someone else changed on the base branch is never overwritten or merged unseen.
- Nothing goes to your tracker unless you ask. When you do, each ticket is filed as written, under the plan's parent ticket if it has one.

## What it leaves out

It doesn't track down causes or try things out: that's `research`'s job. When you bring a bug's findings, the plan builds on them; one with none goes to `research` before any spec, so the fix lands at the proven cause, not wherever the symptom shows. It doesn't spec an area as it stands with no change to it, or plan an upgrade on its own; both were paths nobody took. It doesn't group plans into epics: a plan per feature does the same.
