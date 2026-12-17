# Evals

The repo's eval suite runs real requests against the skills with `claude plugin eval`, with and without the plugin, so a change to a skill shows whether what it's for still happens. The whole suite runs in minutes for cents, and one skill can run alone.

## Why

A cut that reads fine can still drop something a skill was doing, and nothing showed it until it misfired in your work. An eval checker you used before took hours and over $30 a run, so a suite here has to stay small and cheap enough to run on every change.

## What

A handful of cases under `evals/`, one folder each, tagged by the skill it tests: commit conventions, a PR body with no AI attribution, voice in a long reply, review raising only the real bug in a seeded diff, `same-page` asking one question, and `build` stopping at a red test before it writes the code. Each case builds a small throwaway repo, asks for a real action, and is graded mostly by free pattern checks on what happened.

## Decisions

- **A few small cases, not a case per rule**: Why: each case costs a run, and these six cover the behaviours you'd notice first if a cut broke them.
- **Haiku for the suite, Opus for one skill when deciding a cut**: Why: Haiku costs about a fortieth of Opus and runs a case in seconds; you run the skills on Opus, so the decision on a cut is checked there, one skill at a time.
- **Free graders first, a model grader only where a pattern can't judge**: Why: pattern checks cost nothing and give the same answer every run.
- **A real action, not a request for text**: Why: asked only to write a commit message, Haiku answered without loading the skill, so the case tested nothing.
- **A hard cost cap on every run**: Why: a runaway case should stop at cents, never reach dollars.

## Acceptance criteria

- `claude plugin eval . --scaffold --allow-tools Bash Write Edit --runs 1 -j 8 --max-cost-usd 0.25` runs every case on Haiku, with and without the plugin, in under 5 minutes.
- `claude plugin eval . --scaffold --allow-tools Bash Write Edit --tag commit --model opus --ablation none --max-cost-usd 0.5` runs only commit's case, on Opus.
- Each case needs no network and no personal settings; its scaffold builds everything it uses.
- Results stay out of git.

## Out of scope

- A case for every skill, and cases that need a real host, tracker or vault.
- Running evals in CI.
