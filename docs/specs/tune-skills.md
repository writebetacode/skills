# Tune skills

`tune-skills` re-tunes everything in this repo for a newer model: skills, agents, docs and scripts. It proposes what would work better, changes behaviour only once you agree, and leaves one true spec per area. It lives in this repo only and never ships with the plugin.

## Why

Skills tuned for an older model carry lines a newer one no longer needs. Rewriting them by hand each time is hard to repeat, and a behaviour change slips into a rewrite easily. And a full read of the repo is the best time to ask what would work better.

## What

You run it when a newer model comes out, with notes for the run if you have any. It audits the repo, then plans the work through `plan` and builds it through `build`.

## Behaviour

- Only you can start it.
- It reads every tracked file whole, itself, and changes nothing while it audits. It leaves only the changelog and the licence alone.
- For a line whose purpose isn't clear, it reads the commit that added it, to learn what went wrong without it and for which model.
- It sorts what it would change into rewrites, which keep every behaviour and fact, and behaviour changes, which are yours to settle, as is a repo rule it would change.
- It brings you each behaviour change on its own: what happens today, what it would change, what you'd see after, and why. It brings every change it expects to work better for you.
- A note you give about how something behaves is looked into and comes back as a proposal, even where it would have changed nothing.
- It reopens a spec's Decision when it sees a better choice, saying what its reason misses or what has changed.
- A change you decline is recorded in the repo's list of proposed improvements, with your verdict.
- When it isn't sure a line still does something, the line stays.
- Specs end as exactly one per area, each true. Where a spec and the text differ, the spec changes to match, unless the spec's way would work better or the behaviour looks unintended, which it asks you about.
- It plans one MR, with its audit as the research: the specs first, then one commit per rewritten skill, agent, doc or script, starting with the rule files (`prompt-writer`'s and `voice`'s rules, and the spec rules), then one per agreed change. It builds on your go.
- Text an agent reads is rewritten by `prompt-writer`'s rules and text people read by `voice`'s. Rewritten code keeps the same output, exit code and effects.

## Decisions

- **A stored command, with no model named in it**: Why: each re-tune is repeatable, and the command doesn't go stale with the model.
- **Nothing is settled, specs and repo rules included**: Why: each is the best attempt so far, and a re-tune that keeps what's there by default only trims words.
- **Behaviour changes are agreed before the plan**: Why: otherwise one slips into a rewrite unnoticed.
- **Unsure means keep**: Why: a line costs a few words, and a lost behaviour misfires in your daily work.
- **It reads every file itself, never through a helper's summary**: Why: a summary can't show which lines change nothing.
- **Repo-only**: Why: nobody installing the plugin needs it. It's still held to the same checks as any skill.
- **Rule files are rewritten before any other rewrite, and later rewrites read them from the branch**: Why: the rewrites after them then follow the agreed rules, and the installed plugin still has the last release's.

## Out of scope

- Rewriting history: the changelog and the licence.
- New skills and agents, which go through that list of proposed improvements.
