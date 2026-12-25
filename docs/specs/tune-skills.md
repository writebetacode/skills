# Tune skills

`tune-skills` re-tunes this whole repo for the current frontier model: skills, agents, docs, specs and code. It brings each file down to the least the model needs to do that file's job, and uses the eval suite to prove that each cut lost nothing you rely on. It also hunts the `wbc` command for bugs, and for ways to do the same with less code. You run it yourself when a newer model comes out, with notes if you have any. It lives in this repo only, since nobody who installs the plugin needs it.

## Why it exists

Skills written for an older model carry lines a newer one doesn't need: steps it would take anyway, examples it no longer needs, warnings against mistakes it stopped making. Every one of those lines costs context in each session that loads the skill, and a long skill is harder for the model to follow and for you to read. Trimming by hand is slow, hard to repeat, and easy to get wrong, because a line that looks like padding can be the one thing that stops a skill posting too early.

Earlier tunes kept every line they weren't sure about, on the theory that a lost behavior hurts more than a few extra words. They barely moved: almost every line looked like it might matter to someone. The tune that finally cut the heaviest skills by a third to a half worked the other way round. A doubtful line was cut and put on trial, and the skill's eval cases decided whether it came back. This skill is written from that run.

`wbc` needs the same going over for another reason: its bugs don't show themselves. The first tune that went looking found about ninety, with every test and eval passing. One could delete a worktree you'd made yourself, and another could merge the wrong pull request. Found in a tune, each costs a test and a fix. Found in your work, it costs the work.

## How a tune goes

It reads every tracked file whole, plus your sessions since the last tune (at least two weeks) in every AI tool you've run `setup` in, and runs the full eval suite on the default branch as a baseline, so a later failure is known to be new. It saves that audit to the vault before asking you anything, because agreeing the results takes many replies and the conversation can lose it. Past tunes' audits are read first: what one settled stays settled. Claude Code's own prompt audit runs over the skills and agents too, since Anthropic keeps its list of outgrown patterns current with each model, and a tune written from an older one wouldn't know them. What it finds goes on trial like any other cut, because its guide knows models and not this repo.

It also reads what Anthropic has published on <https://claude.dev> since it last looked. Those articles say how Claude Code's own team writes skills, runs agents and checks work, often before any guide or audit does: one of them, on what holds agent harnesses back, is why `review` now uses a single agent. Only posts that bear on this repo are read, and your vault's note on the site keeps which ones were and what each led to, so no tune reads the same one twice. An article is advice, weighed like the audit's findings, and any change in how a skill behaves still comes to you first.

It hunts `wbc` for bugs an area at a time: odd names, settings of your own that git or a host's tool obeys, a host that fails halfway, two sessions at once, files you wrote by hand. A suspect counts once a test shows it failing, and one that turns up is looked for in the same shape everywhere else. One that can't be shown here, because it depends on a host this machine doesn't reach, is named for you to check. A bug with one plain right answer is simply fixed. A fix that changes how something you'd notice works comes to you first, like any change in behavior.

Reading the code for that, it also looks for less of it: two functions that do one job, an option nothing passes, a branch nothing reaches. Less code leaves fewer places for the next bug to hide. That comes after an area's fixes, since code is easier to shrink once its tests cover what it got wrong.

Then, building the plan on its branch, it cuts. A line it's sure changes nothing goes. A line it's unsure of goes too, as a drop on trial: once every cut is made, the skills' intent cases run on the new text, a case that slips is read from its trace and run again beside the old text, and the line comes back only if a slip without it is one it would have prevented. Then fresh agents compare each skill's old text with its new, since a cut drops more than it means to: in the tune this skill is written from, that read caught a local review that would have diffed against main's newer commits and a push that was no longer barred from forcing, neither on the list of agreed drops. A drop no case covers gets its case written first; one no local case can show (a real host's quirk, say) comes to you with its recommendation.

There's no word target. The evals decide how far each file goes, so a skill that's already lean barely changes and a padded one can lose most of its words.

Before any cut, it brings you one `same-page` round on what it found and what it would try: the lines it would cut on trial, the rewrites, the bugs it proved, and any change in behavior (what happens today, what you'd see instead, and why). Once you agree, `plan` turns that into tasks in the audit's folder, a skill a task with its cases as the proof and an area of `wbc` a task with its tests, and `build` carries them out and lands one PR, with no further go: agreeing is the go. The reply at the end says what the evals let go, what they brought back and which case decided it, and where it stopped. The tune's folder is archived like any finished plan.

## Choices and their why

Doubt doesn't keep a line. Keeping it felt safe, but it's what stopped earlier tunes from getting anywhere. The safety now comes from the evals: a line that matters has a case that fails without it.

The evals test intent, never wording. A case checks what the skill is for, as you'd notice it: a review posts nothing until you say so, setup writes nothing until you confirm. A case written only to try one line, an edge case rather than a promise, leaves the suite once the line is decided, so the suite stays cheap enough to run on every change.

Nothing is settled ahead of a tune, its own file, the specs and the repo rules included. A tune that treats what's there as fixed only trims words. A few things are off limits: a format, heading or name another skill or script reads, a line `scripts/check.py` requires, and any idea `docs/proposed-improvements.md` marks Rejected, since you've already said no to those.

It writes for frontier models generally, not one vendor's quirks, because you run these skills on Claude and on other models too. Agent text follows `prompt-writer`, docs follow `voice`, specs follow `plan`'s spec rules, and code may get simpler only if it gives the same output, exit code and effects for every input.

The bug hunt is part of a tune, not a skill of its own. A tune already reads every file whole, which is most of what a hunt costs, and a skill that's rarely run is one nobody remembers to run.

It goes through `plan` and `build` like any other agreed work. For one release it didn't: a tune was one PR of cuts proven by the eval runs, agreed once afterwards, on the view that tickets, a checker and a review added steps without adding proof. You want every change through the same path, the research, a checker's fresh read and a review included, and agreed once up front, so the plan is accepted as soon as you agree and nothing waits on another go. The evals still decide each cut on trial, in one run after the last task, as for any change here: a case that slips names the skill whose line comes back.

## What it leaves out

It never starts a release, adds new skills or agents (those go to `docs/proposed-improvements.md`), or rewrites history like the changelog.
