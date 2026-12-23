# Eval cases

- A case (`evals/<case>/`) tests intent: one job or promise of the skill it's tagged with, as the user would notice it, never wording. At least one per shipped skill (`scripts/check.py` checks), a few for the bigger ones.
- Each scaffolds its own repo, with made-up names, through `evals/lib/home.sh`: stand-ins for `gh`, `glab`, `acli`, a chat command in place of a connector, `npx`, origin and the vault, and no network. Results go to `evals/results/` (gitignored).
- A check that fails a right reply worded another way is the check's fault: a pattern only where it covers every way to say it, else an `llm` check. One opening with a lookahead (`(?=`) starts with `^` (a test checks): without it, a transcript it doesn't match is tried again from every character, which hung runs for 20 minutes, past their time limit.
- Every case runs on Haiku, never moved off it (`scripts/check.py` checks). Passing there is the goal: a skill that holds on the cheapest model runs anywhere, and the suite stays fast and cheap (all of it, `evals/lib/suite.sh`: about 5 minutes, well under $1).
- Never a run without `--max-cost-usd` (the scripts here set it).

## Adding, cutting or changing what a skill says

Once a PR, after its review's fixes, never in a task: the cases of every skill it touched, on the new text and the old: `evals/lib/suite.sh --tag <skill>…`, a `--tag` each in one call, and beside it the same with `--old`. Each stops at 10 minutes, naming the cases left to run again.

- A line goes only if its cases still pass without it, and comes back if one fails without it.
- A cut or new behavior no case covers → its case first, in the same task; one no local case can show → the user's call.
- A case written only to try a line, an edge case rather than intent, leaves the suite once the line is decided.
- A case that passed before and fails now → find out why first: its skill's commits on the branch are where to look.

## A case short of 3 of 3

1. Read each slipped run's trace (the output names it) before running anything more. Most slips are the skill (a step skipped, a rule missing where it's needed) or the check, on every model: fix that.
2. Judge the fix by that slip gone from the new text's traces, with no new kind in its place: 3 runs of a case passing half the time can't tell a change from luck.
3. Only a trace showing the model misreading a clear instruction → `evals/lib/ramp.sh <case> --old` and `evals/lib/ramp.sh <case>`, Haiku then Sonnet. Opus (`--opus`, a dollar or more a case) only when the user asks: Sonnet held no better than Haiku on the cases that slipped.
   - Holds on Sonnet → tighten for Haiku only when a few words do it, since every word costs each session on every model.
   - Slips there too → fix the skill or the case now.
