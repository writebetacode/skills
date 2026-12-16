# Tune skills

`tune-skills` re-tunes everything in this repo for current frontier models: skills, agents, docs and scripts. It proposes what would work better, changes behaviour only once you agree, and leaves one true spec per area. It lives in this repo only.

## Why

Skills tuned for older models carry lines newer ones don't need, or lean on one vendor's quirks. Rewriting by hand is hard to repeat, and a behaviour change slips into a rewrite easily.

## What

You run it when a newer model comes out, with notes if you have any. It audits the repo and how the skills ran in your sessions, then plans the work through `plan` and builds it through `build`.

## Behaviour

- Only you start it. It reads every tracked file whole, itself, changing nothing while it audits; the changelog and licence stay as they are.
- A line whose purpose isn't clear is traced to the commit that added it, to learn what went wrong without it.
- It reads your sessions from the past two weeks, or back to the last tune if longer, in Claude Code and Antigravity CLI, for corrections, repeated asks and rules that didn't hold; each becomes a lead. The audit says how far back the sessions went.
- It saves the audit in the plan's folder before its first question.
- It sorts changes into rewrites, keeping every behaviour, and behaviour changes, yours to settle one at a time: what happens today, what would change, what you'd see, and why. It reopens a spec's Decision when it sees a better choice.
- A change you decline goes in the repo's list of proposed improvements with your verdict.
- When unsure a line still does something, the line stays.
- Specs end as one true spec per area.
- It plans one MR, its audit as the research: specs first, rule files next, then a commit per rewritten skill, agent, doc or script, then one per agreed change. Agreeing its proposals is the only agreement it asks for; from there it plans, builds, merges and cleans up without a go. Releasing stays yours.
- Agent text follows `prompt-writer`'s rules for frontier models generally, people's text `voice`'s; rewritten code keeps its output, exit code and effects.

## Decisions

- **A stored command naming no model**: Why: each re-tune is repeatable and doesn't go stale.
- **Frontier models generally, not one vendor**: Why: you run these skills on Claude and on other frontier models like Gemini.
- **Nothing is settled, specs and repo rules included**: Why: a re-tune that keeps what's there by default only trims words.
- **Behaviour changes agreed before the plan**: Why: otherwise one slips into a rewrite.
- **Unsure means keep**: Why: a line costs a few words, and a lost behaviour misfires in your daily work.
- **Agreeing its proposals is the only agreement**: Why: asking for the same yes again in `plan` or before building adds nothing.
- **Two weeks of sessions at least**: Why: tunes can run hours apart, and a window starting at the last one would hold almost nothing.
- **It reads every file itself**: Why: a summary can't show which lines change nothing.
- **Sessions are part of the audit**: Why: a file shows what a skill says, a session what it did.
- **The audit is saved first**: Why: agreeing proposals takes many replies, and the conversation can lose it.
- **Rule files are rewritten first, read from the branch**: Why: later rewrites follow the agreed rules, and the installed plugin still has the last release's.
- **Repo-only**: Why: nobody installing the plugin needs it.

## Out of scope

- Rewriting history; new skills and agents, which go through proposed improvements.

## Questions

- Over 600 words before. Cut it? → Cut, with related decisions grouped, but it still runs past 600: every decision that still holds stays, as agreed with the lean-skills request.
