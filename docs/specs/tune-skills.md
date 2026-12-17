# Tune skills

`tune-skills` re-tunes everything in this repo for current frontier models: skills, agents, docs and scripts. It proposes what would work better, changes behaviour only once you agree, and leaves one true spec per area. It lives in this repo only.

## Why

Skills tuned for older models carry lines newer ones don't need, or lean on one vendor's quirks. Rewriting by hand is hard to repeat, and a behaviour change slips into a rewrite easily.

## What

You run it when a newer model comes out, with notes if you have any. It audits the repo and how the skills ran in your sessions, then plans the work through `plan` and builds it through `build`.

## Decisions

- **A stored command naming no model**: Why: each re-tune is repeatable and doesn't go stale.
- **Frontier models generally, not one vendor**: Why: you run these skills on Claude and on other frontier models like Gemini.
- **Nothing is settled, specs and repo rules included**: Why: a re-tune that keeps what's there by default only trims words.
- **Behaviour changes agreed before the plan, and agreeing them is the only agreement**: Why: otherwise one slips into a rewrite, and asking for the same yes again adds nothing.
- **Unsure means keep**: Why: a line costs a few words, and a lost behaviour misfires in your daily work.
- **It reads every file and two weeks of sessions itself**: Why: a summary can't show which lines change nothing, and a session shows what a skill did, not just what it says.
- **The audit is saved first**: Why: agreeing proposals takes many replies, and the conversation can lose it.
- **Repo-only**: Why: nobody installing the plugin needs it.

## Acceptance criteria

- Only you start it; it reads every tracked file whole, changing nothing while it audits.
- It saves the audit in the plan's folder before its first question.
- Each proposed behaviour change comes to you one at a time: what happens today, what would change, what you'd see, and why.
- A change you decline goes in the repo's proposed improvements with your verdict.
- It plans one MR and builds it through to a merge with no further go; releasing stays yours.

## Out of scope

- Rewriting history; new skills and agents, which go through proposed improvements.
