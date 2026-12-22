# This repo's rules

This repo holds a few rules of its own, on top of what the shipped skills do, and they live in its `AGENTS.md`, which every session here reads. The one long part, how to write, run and judge an eval case, sits in `evals/AGENTS.md`: only work on the evals or a skill's text needs it, and in the main file it was nearly a quarter of what every session loaded. A map of `wbc`'s code sits in `cli/AGENTS.md` for the same reason. The main file says when to read each, since a nested file isn't loaded by itself for every kind of work. They're for whoever maintains the repo, which in practice means agents working with you, and change nothing for people who install the plugin. Where one of them and a skill's own wait differ, the repo's rule wins here.

They cover five things: how an agreed request runs to its merge, how specs stay true, how a change to a skill is proven by the evals, how text and code here are written, and what happens after a release.

## An agreed request runs through

Once you and the agent agree a request through `same-page`, it runs to its merge with no further go: `plan` turns it into specs, tickets and tasks a checker confirms, standing in for your approval, then `build` commits each task, opens the PR, has `pr` merge it, prunes the branches and archives the plan. The agent comes back to you only for what puts the two of you off the same page: a question only you can answer, work drifting from what was agreed, or a checker's or reviewer's finding it disagrees with. A step that fails, or a conflict it can't settle, still stops where its skill says. Findings the end review marks as possibly worth withdrawing stay unfixed and are named in the last reply, without stopping.

This exists because every go the skills waited for in this repo got the same answer. The shipped skills still wait for everyone else, whose repos have their own reviewers and CI, so the rule lives here and not in them.

Follow-up work asked for in the same session stays on that session's branch, since you want a session's work in one PR. Releasing never happens through this: `/wbc:release` reaches everyone who installed the plugin, so it's yours alone. After a release here, the agent updates your installed plugin (and re-imports it into `agy` if that's installed) and tells you a restart loads it, because the skills you run are the installed copy, not this checkout.

Every agreed request goes through `plan` and then `build`, a tune of the skills included. Skipping the plan once skipped its research and its checker too, and you had to ask where it went.

## Specs stay true

Each area has one spec in `docs/specs/`, written to `plan`'s spec rules: the intent behind the area, so someone new to it months from now can pick it up. That means what it is, why it exists, the choices behind it and why, and the promises it keeps. A spec holds no acceptance criteria, since those belong to tickets and change as the code does, and it stays a 10-minute read at most. `scripts/check.py` checks both here.

A change to what a skill, agent, command or repo rule does updates its spec in the same commit, unless a plan wrote that spec already: then it's on the branch from the start. A spec left for later usually isn't updated, and `review` and `plan` hold new work to specs, so a drifted one misleads them.

## Changes are proven by the evals

The eval cases in `evals/` test intent: each guards one job or promise of the skill it's tagged with, the way you'd notice it if it broke, and never the skill's wording. Every shipped skill has at least one, the bigger skills a few, and `scripts/check.py` fails a skill with none. Each case builds its own throwaway repo with made-up names, and stand-ins for `gh`, `glab`, `acli`, the git host and the vault, so nothing reaches the network or your own settings.

Adding, cutting or changing what a skill says runs its cases on the old text and the new, once per pull request, when its tasks and its review's fixes are done. Every skill it touched goes in that one run. They used to run before each commit, and one planned pull request asked for the same skill's cases four times. Little was lost by stopping: the old text is the default branch's, so a run partway through was already judging the whole branch so far, never the one task. A case that slips names its skill, which points to the commits to go back to. A line goes only if its cases still pass without it, and comes back if one fails without it. A cut or new behavior no case covers gets its case first; one no local case can show goes to you. A case written only to try one line, an edge case rather than intent, leaves the suite once that line is decided, so the suite stays about what you expect and stays cheap.

This exists because cuts that read fine kept dropping things the skills did, and nothing showed it until they misfired in your work. An earlier suite only checked that a skill ran, which couldn't prove a cut safe.

Every case runs on Haiku, never moved off it: passing on the cheapest model is the goal, and it keeps the suite fast. A case that slips there is read from its traces first, since most slips are the skill or the check, on every model. Only one where the model misread a clear instruction is ramped to Sonnet, on the old text and the new, so a change is judged where the case holds; slipping on Sonnet too means the skill or case needs work now. Opus runs only when you ask: on the cases that slipped, Sonnet held no better than Haiku at three times the cost, and two ramps to Opus cost more than every Haiku run that fixed them. Every run has a cost cap, and the full suite stays well under a dollar, because an earlier checker cost over $30 a run and you stopped using it.

## Writing here

Text an agent reads follows `prompt-writer`; text people read follows `voice`. Each fact lives in one place, except a rule every skill needs, which is either one command they all run or an identical line in each skill that `scripts/check.py` checks word for word. Ideas for new skills or features go to `docs/proposed-improvements.md` with your verdict, and one you've rejected is never proposed again.

A step that comes out the same every time is a `wbc` command the skill runs, never prose the model carries out; a step that's partly judgment splits, the command doing the rest. Prose steps came out a little differently each run and on each model, and the slips were silent: an empty release, a dropped co-author.

All of that is one program, `wbc`, and there's no shell beside it: `scripts/check.py` fails a shell script anywhere but the launcher that starts it and the evals' scaffolds, and a file to run in any skill's folder. The two things only this repo runs, its Markdown hook and what `tune-skills` reads your past sessions with, are TypeScript that uses `wbc`'s own code. Scripts were quick to add and nothing tested them. `wbc` is held to more. Its behaviour is covered by its own tests, a skill can't name a command it doesn't have, it needs no packages to run, and the tools that check it are pinned to exact versions with their lockfile committed. `scripts/check.py` runs all of that. A bug in it stops work that prose would have let a model muddle through, and a tool that updates itself can break a check nobody touched. The lockfile sits beside the command, not at the plugin's root, where Claude Code would install its packages for everyone who has the plugin.

`wbc`'s code sits in a folder per job, its tests in the same folders, so someone new can go from a command to its code without reading the rest. With every file side by side, you couldn't tell what belonged together. `cli/AGENTS.md` maps it, and a test fails when the map and the folders stop matching, because a map that's wrong is worse than none.

## What it leaves out

The shipped skills' own waits stay as they are for everyone else. How skills are written and checked in detail lives in `prompt-writer` and `scripts/check.py`, not here.
