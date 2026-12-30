# Evals

The eval suite in `evals/` runs real requests against the skills with `claude plugin eval` and checks that each skill still does what it's for. It's how a change to a skill gets proven: run the skill's cases on the new text, and a cut that loses something you rely on shows up as a failing case before it ships. Each case runs once, on Sonnet at medium effort, and only one that slips is run again, on the old text and the new.

## Why it exists

A cut that reads fine can still drop something a skill was doing, and nothing showed it until it misfired in your work. The first suite here was a handful of smoke tests: did the skill load, did it produce roughly the right thing. That couldn't prove a cut safe, so lines that might have mattered were kept out of caution, and skills stayed long. The suite now tests intent, so a doubtful line can be cut and the cases decide.

## What a case is

Each case is a folder under `evals/`, tagged with the skill it guards, and guards one job or promise of that skill the way you'd notice it if it broke. A review posts nothing until you say "post it". Setup writes nothing until you confirm. Daily's standup lists the review waiting on you with the command to start it. A ticket search runs before a ticket is filed. A case never checks wording, since wording is exactly what a tune changes.

Every shipped skill has at least one case, the bigger skills a few, and `scripts/check.py` fails a skill with none. It also fails a case the eval tool can't read, which a paid run would only mention at its end. They don't try to cover everything a skill does: a few promises per skill are enough to catch a cut that broke its point.

Most cases are small, one job from start to finish. One of `build`'s is long on purpose: a plan of three tasks that an earlier session left halfway through the second. The small cases nearly always passed and had no second task to lose, so they couldn't show whether a skill loses its place, which happens in long work and across sessions. Each step it could skip has its own check, so a run says which steps went missing and not only that something did.

Most cases name their skill, since they test what it does once it's running. That hid a real gap: asked in plain words, Claude often did the work itself, with no skill loaded, and every case still passed. So `build`, `voice` and `plan` each have a case that asks the way you would, naming nothing, and two more ask for something no skill should start for, since a description that pulls in small jobs can pull in questions too.

A case can also be written to put one doubtful line on trial, which is sometimes an edge case by nature. It runs with and without the line; the line stays only if the case fails without it. Once the line is decided, that case leaves the suite unless it turned out to guard a promise.

## How a case runs

A case's scaffold builds everything it uses: a small repo with made-up names, an `origin` that looks like GitHub or GitLab but is a local bare repo, a throwaway vault from the repo's presets, and stand-ins for `gh`, `glab` and `acli` that answer from files the case writes and keep a list of every call that reached them. A connected tool like Slack can't be stood in for, since the eval runner fakes only a plugin's own servers, so a case that needs chat names a command for it in its Daily line, and that command gets a stand-in too. The shared helpers for that live in `evals/lib/`, which isn't a case; they also put the real `git`, the two commands it starts for a fetch or a push, and `python3` first on the path, since macOS's stand-ins for them hang or fail in the eval's sandbox, and a run that saw one fail once told the user it couldn't run git, and the real `node`, which a run can't find by itself and every skill needs through `wbc`, and a stand-in for `npx` that finds nothing to lint, since without the network markdownlint can't run and a model takes the failing lint for a blocker and stops. Nothing reaches the network, and nothing reads your own settings, `CLAUDE.md` or vault, so a case gives the same answer on any machine.

Graders check what happened, mostly with free pattern checks: which skill loaded, which commands ran in what order, what was written or never written, and what reached the host. A promise like "nothing posts until you say so" is checked against that last list, never against the commands the model typed: once `wbc` makes the calls, a check for a typed `gh` would pass whatever was posted. A model grader judges only what a pattern can't, like whether a tightened prompt kept every rule; it sees only the final reply and the files written, never the commands run. Results go to `evals/results/`, which git ignores.

## Choices and their why

Every case runs on Sonnet at medium effort, since that's the least you'd run these skills on. They ran on Haiku at first, because it's the cheapest and a skill that holds there holds anywhere. But you never run it, and getting it to hold kept adding words that every session then paid for. On four cases where Haiku kept slipping, Sonnet passed 12 of 12 runs on the older, shorter text, while a whole evening of rewording only got Haiku to hold most of the time. `scripts/check.py` fails a case on any other model, and the suite's script sets the effort, since a case can't.

A run on Sonnet costs at least ten times one on Haiku, and the whole suite about $10, so it runs less. An earlier checker cost over $30 a run and you stopped running it, so cost decides whether a suite gets used at all. A pull request runs only the cases of the skills it touched, once each, on the new text. More runs, and the old text to compare with, are for a case that slips. Every run has a cost cap.

When a case slips, its trace is read before anything runs again, because most slips aren't the model. The trace shows the skill missing a line where it was needed, or a check failing a right reply worded another way. When the local review case and the case for planning across two repos slipped, Sonnet passed neither once in three runs, where Haiku passed each two in three: both skipped the review's subagents on a small change, and both asked a plain question where the plan never said to ask through `same-page`. So the skill or the check gets fixed. Three runs of a case that passes half the time can't tell a change from luck, so a fix is judged by its slip gone from the new text's traces, with no new kind in its place.

Saying an instruction again, or louder, isn't a fix. It costs words in every session, and what competes with the line is still there. If the instruction is already clear and rewording what's around it doesn't help, it comes to you.

Plan asking its later questions through `same-page` shows what a real fix looks like. Its line said "in `same-page` rounds", and every model up to Opus took that as a style and asked plainly. Naming the skill brought Opus to 3 of 3.

A case that tests what a skill does asks for a real action, never just text. Asked only to write a commit message, the model answered without loading the skill, so the case tested nothing. Only a case that tests whether a skill starts can ask for text alone.

Free graders come first, since they cost nothing and give the same answer every run. A pattern checks what a step achieved, not one way of writing it: a proof in a copy counts however the copy was made or the test output trimmed, and a commit counts whether the model typed it or a command made it, so old text and new are judged alike. Where right answers can be worded in too many ways for a pattern, a model grader checks it: a pattern for "divided by 100 twice" failed a reply that said each line divides by 100. A check that wanted one command's exact text and the test runner's full summary once failed a sound proof on Opus, and the case looked broken on every model. A model grader votes two of three to steady its answer, and its criteria name exactly what fails. It's Sonnet too: as the judge, Haiku failed two replies that did just what their case asks.

## Running it

A script runs the suite the same way every time, `evals/lib/suite.sh`: every case, or one skill's or just the ones named (`--tag <skill>`, `--case <case>`), side by side and once each unless told (`--runs 3`). It's over 10 minutes after its first run starts, whatever it runs: what's still going then is stopped and named, and what finished still counts. So it is when you stop it yourself, since runs left behind would go on spending. Getting ready isn't counted: it was once, and on a busy machine a short limit was gone before anything ran. A run has a time limit of its own, but it doesn't cover the checks on it, and one check that never ended once held a run up for 20 minutes. It also starts nothing more once it has spent $15. A case whose files can't be loaded is named as having no result, since one once counted as a pass with nothing run. A pull request that changes skills runs theirs once, when it's written. With `--old` it runs on the old text, a worktree of the default branch with this branch's cases copied in, so both sides run the same cases. It says which cases fell short and keeps their traces, so they can be read before anything else runs. The eval command takes a dozen flags, and a run typed by hand could leave out one, the cost cap included; the script carries them.

## What it leaves out

It doesn't run in CI, doesn't reach a real host, tracker or vault, and tests only the start of `tune-skills`: that its audit of a small made-up repo runs Claude Code's own, finds a bug and some spare code planted in the repo's command, writes down all it found, and asks you before changing anything. A whole tune is driven by the suite, so the suite can't also be what guards it.
