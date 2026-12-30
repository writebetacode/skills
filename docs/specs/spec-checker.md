# Spec checker

The spec checker is a fresh agent that reads a whole plan once, after its specs, tickets and tasks are written and before any code exists, in place of your approval. Only `plan` calls it. It reports what's wrong and changes nothing; `plan` fixes what it finds. A gap, a clash between specs, a criterion nobody builds, or a task that adds a second way to do something turns up while it costs an edit, not when `build` runs into it or a reviewer finds it.

## Why it exists

A plan's writer reads what they meant, not what they wrote, and fills its gaps without noticing. Everything after the plan builds on it: tickets on specs and the request, tasks on tickets, code on tasks. So anything the plan misses costs more the later it's found. A spec that contradicts another surfaces in review, a criterion no task covers ships unbuilt, and a task rebuilds a helper the repo already has.

It also carries the weight your approval used to. You agree the request with `plan` up front, and walking you through every spec afterwards mostly asked you to approve what a careful read had already confirmed. The checker is that careful read.

## What it reads and looks for

It gets only paths: the plan folder, the rules for each kind of file the plan holds (specs, tickets and tasks), and, for each repo the plan touches, the checkout holding the plan's specs, which specs those are, the branch they started from, its spec folders and its related repos. It checks every file in the plan against its rules, so a spec carrying acceptance criteria or how it's built, or a ticket saying how, is flagged as not belonging.

Beyond those rules, it looks for:

- a spec or task breaking one of the repo's own rules, in its `CLAUDE.md`, `AGENTS.md` or `CONTRIBUTING.md`, nested ones included;
- a clash: a spec contradicting another spec, saying the same thing twice, or using a term differently;
- a promise or a reason an area's spec held before this plan and lost without the request asking for it, which only a look at both versions shows;
- something missing: an item in scope that nothing covers, a term never defined, or an open question that would block the build;
- a ticket that says how (code, files, a fix), or a criterion that isn't an outcome someone could observe, since tickets carry the what and why and leave the how to tasks;
- acceptance criteria that don't trace both ways: each part of the request should have one, and each should trace back to the request or the specs, apart from the fixed criteria for work no test can catch;
- a pull request whose list of what it needs built first doesn't match the code its tasks use: too short, and another AI tool starts it before that code is there; too long, and it waits for nothing;
- a task adding what the repo or a related repo already has, or building on a way the repo is moving off (newer code doing it differently, a deprecation, a migration under way), citing both sides.

Its reply is a verdict, ready or gaps, then a numbered list of findings. Each one has a type (missing, doesn't belong, clash, unclear, reuse or pattern), names the file and section, states the problem in a sentence, cites the rule or the line it rests on, and suggests a fix.

## Choices behind it

It's a plain subagent told to follow a file of `plan`'s, not an agent of the plugin's own, so nothing but its instructions keeps it to reading.

It sees none of the conversation and is never a copy of the planning session. A checker that heard what was meant fills the gaps the way the writer did; one that reads only the files reads them the way a later reader will.

It runs once, over the whole plan, after everything's written. It used to run on each spec alone, and later twice, on the specs and then on the tickets and tasks. But criteria trace to the request and the specs, and tasks trace to criteria, so one read across all of it catches what two did, for half the cost. It isn't rerun after `plan` fixes its findings: `plan` checks its own fixes, and a second pass mostly cost time.

It searches past the paths the tasks name, by what a task does as well as by name, in the repo and its related repos, because what a task would duplicate lives outside the files it touches. To tell which of two ways the repo is moving toward, and what a spec said before, it reads git history, and that's all its shell is for.

It flags only what it can cite, never style or wording. A finding you can't check costs more than it saves, and taste isn't a gap.

It only reports. `plan` owns the files: it fixes what it agrees with, settles the rest from the request, research or code, and brings you only what none of those answers, so what only you can decide still reaches you.

## What it promises

It never edits the plan or anything else, and every finding cites the rule or line behind it. A plan that reaches `build` has been read once, whole, by someone who had only the files.

## What it leaves out

Specs written outside `plan` aren't its job: `review` holds those to the spec rules when a pull request adds or changes one. It doesn't read other plans' drafts, since it can't know which will land first. And it doesn't take a second pass over tickets and tasks.
