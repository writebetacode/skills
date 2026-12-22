# Evals

The eval suite in `evals/` runs real requests against the skills with `claude plugin eval` and checks that each skill still does what it's for. It's how a change to a skill gets proven: run the skill's cases on the old text and the new, and a cut that loses something you rely on shows up as a failing case before it ships. The whole suite runs on Haiku in minutes for well under a dollar, and a case that slips there is read from its trace, then tried on a bigger model only when the model misread a clear instruction.

## Why it exists

A cut that reads fine can still drop something a skill was doing, and nothing showed it until it misfired in your work. The first suite here was a handful of smoke tests: did the skill load, did it produce roughly the right thing. That couldn't prove a cut safe, so lines that might have mattered were kept out of caution, and skills stayed long. The suite now tests intent, so a doubtful line can be cut and the cases decide.

## What a case is

Each case is a folder under `evals/`, tagged with the skill it guards, and guards one job or promise of that skill the way you'd notice it if it broke. A review posts nothing until you say "post it". Setup writes nothing until you confirm. Daily's standup lists the review waiting on you with the command to start it. A ticket search runs before a ticket is filed. A case never checks wording, since wording is exactly what a tune changes.

Every shipped skill has at least one case, the bigger skills a few, and `scripts/check.py` fails a skill with none. They don't try to cover everything a skill does: a few promises per skill are enough to catch a cut that broke its point.

Most cases are small, one job from start to finish. One of `build`'s is long on purpose: a plan of three tasks that an earlier session left halfway through the second. The small cases nearly always passed and had no second task to lose, so they couldn't show whether a skill loses its place, which happens in long work and across sessions. Each step it could skip has its own check, so a run says which steps went missing and not only that something did.

A case can also be written to put one doubtful line on trial, which is sometimes an edge case by nature. It runs with and without the line; the line stays only if the case fails without it. Once the line is decided, that case leaves the suite unless it turned out to guard a promise.

## How a case runs

A case's scaffold builds everything it uses: a small repo with made-up names, an `origin` that looks like GitHub or GitLab but is a local bare repo, a throwaway vault from the repo's presets, and stand-ins for `gh`, `glab` and `acli` that answer from files the case writes and keep a list of every call that reached them. A connected tool like Slack can't be stood in for, since the eval runner fakes only a plugin's own servers, so a case that needs chat names a command for it in its Daily line, and that command gets a stand-in too. The shared helpers for that live in `evals/lib/`, which isn't a case; they also put the real `git`, the two commands it starts for a fetch or a push, and `python3` first on the path, since macOS's stand-ins for them hang or fail in the eval's sandbox, and a run that saw one fail once told the user it couldn't run git, and the real `node`, which a run can't find by itself and every skill needs through `wbc`, and a stand-in for `npx` that finds nothing to lint, since without the network markdownlint can't run and a model takes the failing lint for a blocker and stops. Nothing reaches the network, and nothing reads your own settings, `CLAUDE.md` or vault, so a case gives the same answer on any machine.

Graders check what happened, mostly with free pattern checks: which skill loaded, which commands ran in what order, what was written or never written, and what reached the host. A promise like "nothing posts until you say so" is checked against that last list, never against the commands the model typed: once `wbc` makes the calls, a check for a typed `gh` would pass whatever was posted. A model grader judges only what a pattern can't, like whether a tightened prompt kept every rule; it sees only the final reply and the files written, never the commands run. Results go to `evals/results/`, which git ignores.

## Choices and their why

Every case runs on Haiku, and passing there is the goal. Haiku is the cheapest model, so the whole suite stays fast and cheap enough to run on every change, and a skill that holds on the smallest model runs anywhere: on the bigger ones you use today, on other vendors' frontier models, and on a cheaper model if you ever move down. An earlier checker cost over $30 a run and you stopped running it, so cost decides whether a suite gets used at all. Every run has a cost cap.

Some cases slip on Haiku now and then. Most slips aren't Haiku being too small: the trace of a slipped run, which the scripts keep, shows the skill missing a line where it was needed, or a check failing a right reply worded another way, and both hit every model. When the local review case and the case for planning across two repos slipped, Sonnet passed neither once in three runs, where Haiku passed each two in three: both skipped the review's subagents on a small change, and both asked a plain question where the plan never said to ask through `same-page`. So a slip is read first and fixed in the skill or the check. Three runs of a case that passes half the time can't tell a change from luck, so a fix is judged by its slip gone from the new text's traces, with no new kind in its place.

Only a trace showing the model misreading a clear instruction gets ramped. `evals/lib/ramp.sh` runs the case 3 times on Haiku and, short of 3 of 3, on Sonnet, stopping at the first model that passes every run. Run on the old text and the new, it shows whether a change moved where the case holds, which is what tells a regression from a case that was already slipping. Opus runs only when you ask (`--opus`): it costs a dollar or more a case, and two ramps to Opus once cost more than every Haiku run that fixed those cases.

Where a case holds says what to do. Holding on Haiku is the goal. Holding only higher up means the skill works on those models, and tightening it for Haiku is worth it only when a few words do it: repeating an instruction or adding examples a bigger model doesn't need costs words in every session, on every model. Slipping on the top model tried too means the skill or the case needs work now, since no model you'd run follows it reliably. A case never moves off Haiku for good, and `scripts/check.py` fails one that does: running slipping cases on a bigger model by default would only hide what Haiku shows, and raise the cost of every run.

Plan asking its later questions through `same-page` shows how it plays out. Its case once ran on Opus, since Haiku failed it either way. Back on Haiku with the ramp, it slipped on Opus too, so the skill needed work: its line said "in `same-page` rounds", and models took that as a style and asked plainly. Naming the skill brought Opus to 3 of 3 and Haiku from 0 of 3 to 4 of 6. Tightening for Haiku often goes like that: the few words that help it are the ones that were unclear for everyone.

A case asks for a real action, never just text. Asked only to write a commit message, Haiku answered without loading the skill, so the case tested nothing.

Free graders come first, since they cost nothing and give the same answer every run. A pattern checks what a step achieved, not one way of writing it: a proof in a copy counts however the copy was made or the test output trimmed, and a commit counts whether the model typed it or a command made it, so old text and new are judged alike. Where right answers can be worded in too many ways for a pattern, a model grader checks it: a pattern for "divided by 100 twice" failed a reply that said each line divides by 100. A check that wanted one command's exact text and the test runner's full summary once failed a sound proof on Opus, and the case looked broken on every model. A model grader votes two of three to steady its answer, but it's a small model judging, so its criteria name exactly what fails.

## Running it

A script runs the suite the same way every time, `evals/lib/suite.sh`: the full suite, each case once, about 5 minutes and well under a dollar; or one skill's or one case's cases three times each (`--tag <skill>`, `--case <case>`), several skills' side by side. A pull request that changes skills runs theirs once, when it's written. With `--old` it runs on the old text, a worktree of the default branch with this branch's cases copied in, so both sides run the same cases. It's always under a cost cap, and it says which cases fell short and keeps their traces, so they can be read before anything else runs; the ramp, `evals/lib/ramp.sh <case>` and `--old` to compare, is for a model that misread. The eval command takes a dozen flags, and a run typed by hand could leave out one, the cost cap included; the scripts carry them.

## What it leaves out

It doesn't run in CI, doesn't reach a real host, tracker or vault, and doesn't test `tune-skills`, which is driven by the suite rather than guarded by it.
