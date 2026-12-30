# Eval cases

- A case (`evals/<case>/`) tests intent: one job or promise of the skill it's tagged with, as the user would notice it, never wording. At least one per shipped skill (`scripts/check.py` checks), a few for the bigger ones; a `.claude/skills/` one may have its own.
- What starts a skill, its description's job: a case asked in a user's own words, naming no skill, and one near miss that must start none.
- Each scaffolds its own repo, with made-up names, through `evals/lib/home.sh`: stand-ins for `gh`, `glab`, `acli`, a chat command in place of a connector, `npx`, origin and the vault, and no network. Results go to `evals/results/` (gitignored).
- A check that fails a right reply worded another way is the check's fault: a pattern only where it covers every way to say it, else an `llm` check. One opening with a lookahead (`(?=`) starts with `^` (a test checks), else it's tried again from every character and hangs the run.
- Every case runs on Sonnet at medium effort, the least the user runs these skills on (`scripts/check.py` checks the model; `suite.sh` sets the effort, which a case can't).
- Never a run without `--max-cost-usd` (the scripts here set it).

## Adding, cutting or changing what a skill says

Once a PR, after its review's fixes, never in a task: the cases of every skill it touched, once each, on the new text only: `evals/lib/suite.sh --tag <skill>…`, a `--tag` each in one call. It stops at 10 minutes or $15, naming the cases left to run again. All of them (no `--tag`) only for a tune, or a change to every case.

- A line goes only if its cases still pass without it, and comes back if one fails without it.
- A cut or new behavior no case covers → its case first, in the same task; one no local case can show → the user's call.
- A case written only to try a line, an edge case rather than intent, leaves the suite once the line is decided.
- A case that passed before and fails now → find out why first: its skill's commits on the branch are where to look.

## A case that slips

1. Read the slipped run's trace (the output names it) before running anything more. Most slips are the skill (a step skipped, a rule missing where it's needed) or the check: fix that.
2. Then that case alone, 3 times on the new text and beside it on the old: `evals/lib/suite.sh --runs 3 --case <case>`, and the same with `--old`. The old text slips the same way → not this PR's doing: say so, and leave it.
3. Judge the fix by that slip gone from the new text's traces, with no new kind in its place: 3 runs of a case passing half the time can't tell a change from luck.
4. A clear instruction misread → never the same thing said again or louder, which costs every session words: cut or reword what competes with it, else the user's call.
