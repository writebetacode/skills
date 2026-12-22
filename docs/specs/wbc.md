# The wbc command

`wbc` is a command that keeps track of where a skill's work stands, so the model doing the work doesn't have to. Asked what's next, it reads the work so far and gives one step. Told a step is done, it checks that it is, records it, and gives the next one. The model still does everything that takes judgment: it writes the tests and the code, decides which files belong together, and says why a change was made.

It's for the skills, and you'd rarely run it yourself, though you can: asking what's next never changes anything, so it's also a quick way to see where a plan has got to. `build` is the only skill using it so far.

## Why it exists

A skill used to be a program written in prose. It described the whole job, and the model worked out from that where it was: which task came next, whether the tests had run, whether it was time to stop. Models do that well most of the time, and then skip a step without saying so. The skills had gathered reminders against it, like the line telling a model to read its files again after a long session is compacted, and each reminder cost words in every run without closing the gap.

The skills had also been trimmed several times, until there was little left to cut. What was left to change was who keeps the place. Order and stops are the same every time, so a command can hold them, and a model that only ever sees its current step has fewer to lose.

Whether that works can't be argued, only counted. So `build` came first, as a trial: the old one and the new one ran the same long piece of work, and it moved to `wbc` because the new one skipped fewer steps: none in 12 runs, against 2 in 12, too few to rule out luck. Another skill moves over on the same terms.

## Keeping the place

It works out where things stand from what's already there: the plan's own files, the branch, its commits and any uncommitted work. It keeps no second record of a plan, since two records can disagree, and the plan's files are ones you can read and correct yourself. So a new session, a compacted one or a different agent asks the same question and gets the same answer. Stopped halfway through the second of three tasks, the next session is told to carry on with the second, and which uncommitted work is already there.

A small request with no plan has no files to read. It gets the same steps, with its place kept outside the repo and the vault, so it works for someone with no vault. Each checkout has places of its own, so two clones of one repo never touch each other's.

Starting work cuts its branch, unless that branch is the one checked out. Follow-up work belongs on the branch its session is already on, so it starts there as it is, and so does a start that was cut off halfway. A branch that exists but isn't checked out stops the start, since it may be someone's other work.

Only the plan being built matters to the work on its branch. Another one still being written, in the same vault, never gets in its way.

It gives one step at a time, with the files to read for it named. Handing over the whole list would put the model back in charge of the order. Naming the files matters because a step that moved out of a model's hands once took with it the reading it used to force.

## What it won't let slide

A task isn't done until the repo's checks pass: its tests, its formatter and its linter. When one fails, nothing is committed or ticked, the same task stays next, and the reply shows which check failed and the end of what it said.

It doesn't guess what a repo's checks are. Every repo runs them its own way, and a guess that missed the linter would look like a pass. So the model finds them once at the start of a pull request, and they're run the same way for every task after that. A check that already fails before anything has changed stops the start and comes to you, since a later failure wouldn't tell whose it is, and leaving it out quietly would hide that nothing guards the work. A check that rewrites files is refused, since it would rewrite them again before every commit.

A repo can have no checks yet, or only a placeholder where its tests will go. Work can still start there, but only when the model says outright that there are none. Each task is then told so, and asked to hand over the repo's first check once it has written one.

A commit it makes follows the same format as `commit`'s, and holds only the files the model named, along with the plan's own specs when they haven't shipped yet. A message that breaks the format is refused, with what to fix. A commit hook is never bypassed: files a hook rewrites are taken in once, and a hook that still refuses stops the work with its own words.

It can't stop a model from going round it. Claude Code has hooks that could, and they were turned down: they work only there, and these skills have to work under any agent. So a promise like "nothing is pushed until you say so" is still kept by the skill, and `wbc` itself never pushes, posts or merges.

## Working anywhere

It's a plain command with text in and text out, so any agent that can run a shell command can use it. Each reply ends with the exact command to run next, written so it works as it stands, whichever agent or helper runs it.

It's written in TypeScript that Node runs as it is, with nothing to build and nothing to install beside it. The plugin installs as plain files, and a compiled program would have meant one for each kind of machine with every release. Node was already needed to lint Markdown. On a Node too old to run it, it says which version it needs and does nothing else.

It has its own tests, since a bug in it could stop work that a model would have found its way around when the steps were prose. The tools used to test and check it are held at exact versions, so they change only when someone means them to.

## What it leaves out

- Judgment. It never decides what to build, whether a test is a good one, or which review findings to fix.
- Anything on a code host or tracker. Opening, landing and merging pull requests stay with the skills for now. Talking to every host through `wbc`, so one can be swapped for another in one place, is the next thing agreed.
- Writing plans and saving to the vault. Both are agreed directions that come later.
- The other shared scripts. They stay as they are, and `wbc` runs the ones it needs.
