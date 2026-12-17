# Evals

The eval suite in `evals/` runs real requests against the skills with `claude plugin eval` and checks that each skill still does what it's for. It's how a change to a skill gets proven: run the skill's cases on the old text and the new, and a cut that loses something you rely on shows up as a failing case before it ships. The whole suite runs in minutes for well under a dollar, and one skill's cases run alone for cents.

## Why it exists

A cut that reads fine can still drop something a skill was doing, and nothing showed it until it misfired in your work. The first suite here was a handful of smoke tests: did the skill load, did it produce roughly the right thing. That couldn't prove a cut safe, so lines that might have mattered were kept out of caution, and skills stayed long. The suite now tests intent, so a doubtful line can be cut and the cases decide.

## What a case is

Each case is a folder under `evals/`, tagged with the skill it guards, and guards one job or promise of that skill the way you'd notice it if it broke. A review posts nothing until you say "post it". Setup writes nothing until you confirm. Daily's standup lists the review waiting on you with the command to start it. A ticket search runs before a ticket is filed. A case never checks wording, since wording is exactly what a tune changes.

Every shipped skill has at least one case, the bigger skills a few, and `scripts/check.py` fails a skill with none. They don't try to cover everything a skill does: a few promises per skill are enough to catch a cut that broke its point.

A case can also be written to put one doubtful line on trial, which is sometimes an edge case by nature. It runs with and without the line; the line stays only if the case fails without it. Once the line is decided, that case leaves the suite unless it turned out to guard a promise.

## How a case runs

A case's scaffold builds everything it uses: a small repo with made-up names, an `origin` that looks like GitHub or GitLab but is a local bare repo, a throwaway vault from the repo's presets, and stand-ins for `gh`, `glab` and `acli` that answer from files the case writes. The shared helpers for that live in `evals/lib/`, which isn't a case; they also put the real `git` and `python3` first on the path, since macOS's stand-ins for them hang in the eval's sandbox. Nothing reaches the network, and nothing reads your own settings, `CLAUDE.md` or vault, so a case gives the same answer on any machine.

Graders check what happened, mostly with free pattern checks: which skill loaded, which commands ran in what order, what was written or never written. A model grader judges only what a pattern can't, like whether a tightened prompt kept every rule; it sees only the final reply and the files written, never the commands run. Results go to `evals/results/`, which git ignores.

## Choices and their why

Haiku runs the cases first, and Opus only a case Haiku can't show. Haiku costs a small fraction as much and runs a case in seconds, and most promises show on any model. Where a promise only shows on the model you actually run, that case runs on Opus: plan asking its later questions through `same-page` failed on Haiku with or without the line that asks for it, and only Opus showed the line mattered.

Every run has a cost cap, and the full suite stays well under a dollar, about 6 minutes on Haiku plus the one Opus case. An earlier checker cost over $30 a run and you stopped running it, so a suite only helps if it's cheap enough to run on every change. Every case on Opus would cost $7 or more, so Opus runs one skill's cases at a time.

A case asks for a real action, never just text. Asked only to write a commit message, Haiku answered without loading the skill, so the case tested nothing.

On Haiku, a few cases pass only most of the time: Haiku sometimes skips a step the skill spells out. So one run decides nothing. A line is judged by its cases' pass rate across a few runs, old text against new, and a full run is read against the last one, a case that passed before and fails now being looked into first.

Free graders come first, since they cost nothing and give the same answer every run; a model grader votes two of three to steady its answer.

## Running it

One skill, on the default model:

```sh
claude plugin eval . --scaffold --allow-tools Bash Write Edit --runs 3 --ablation none --tag <skill> --max-cost-usd 0.5
```

The full suite drops `--tag`, runs each case once (`--runs 1`) and adds `-j 8 --max-cost-usd 2`; one skill's cases on Opus add `--model opus`. Never run without `--max-cost-usd`.

## What it leaves out

It doesn't run in CI, doesn't reach a real host, tracker or vault, and doesn't test `tune-skills`, which is driven by the suite rather than guarded by it.
