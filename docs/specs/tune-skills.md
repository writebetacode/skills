# Tune skills

`tune-skills` re-tunes everything in this repo for current frontier models: skills, agents, docs and scripts. It proposes what would work better, changes behaviour only once you agree, and leaves one true spec per area. It lives in this repo only and never ships with the plugin.

## Why

Skills tuned for older models carry lines newer ones no longer need, or lean on one vendor's quirks. Rewriting them by hand each time is hard to repeat, and a behaviour change slips into a rewrite easily. And a full read of the repo is the best time to ask what would work better.

## What

You run it when a newer model comes out, with notes for the run if you have any. It audits the repo and how the skills ran in your sessions, then plans the work through `plan` and builds it through `build`.

## Behaviour

- Only you can start it.
- It reads every tracked file whole, itself, and changes nothing while it audits. It leaves only the changelog and the licence alone.
- For a line whose purpose isn't clear, it reads the commit that added it, to learn what went wrong without it and for which model.
- It also reads your sessions from the past two weeks, or back to the last tune run if that was longer ago, across both Claude Code and Antigravity CLI when present (skipping whichever folder isn't there, and failing only when neither exists), for where you corrected a skill, asked for the same thing twice, or a rule didn't hold in a reply. Each is a lead that comes back as a proposal. Claude Code keeps sessions for 30 days unless you've set it otherwise, so the audit says how far back they went.
- When labeling an Antigravity CLI session's folder, it ignores harness and plugin config directories and labels vault-only sessions with the vault folder.
- It saves the audit in the plan's folder before its first question.
- It sorts what it would change into rewrites, which keep every behaviour and fact, and behaviour changes, which are yours to settle, as is a repo rule it would change.
- It brings you each behaviour change on its own: what happens today, what it would change, what you'd see after, and why. It brings every change it expects to work better for you.
- A note you give about how something behaves is looked into and comes back as a proposal, even where it would have changed nothing.
- It reopens a spec's Decision when it sees a better choice, saying what its reason misses or what has changed.
- A change you decline is recorded in the repo's list of proposed improvements, with your verdict.
- When it isn't sure a line still does something, the line stays.
- Specs end as exactly one per area, each true. Where a spec and the text differ, the spec changes to match, unless the spec's way would work better or the behaviour looks unintended, which it asks you about.
- It plans one MR, with its audit as the research: the specs first, then one commit per rewritten skill, agent, doc or script, starting with the rule files (`prompt-writer`'s and `voice`'s rules, and the spec rules), then one per agreed change.
- Agreeing its proposals is the only agreement it asks for. `plan` doesn't play the request back a second time, and from there it plans, builds, merges and cleans up without waiting for a go, as this repo's rules let any agreed request (the repo rules spec). Releasing stays with you.
- Text an agent reads is rewritten by `prompt-writer`'s rules for frontier models generally (not one vendor's quirks), and text people read by `voice`'s. Rewritten code keeps the same output, exit code and effects.

## Decisions

- **A stored command, with no model named in it**: Why: each re-tune is repeatable, and the command doesn't go stale with the model.
- **Target frontier models generally, not one vendor's quirks**: Why: you run these skills mainly on Claude Opus 5.5, and also on other frontier models like Gemini, so clear, agnostic wording works cleanly everywhere without breaking Claude Code's plugin mechanics.
- **Nothing is settled, specs and repo rules included**: Why: each is the best attempt so far, and a re-tune that keeps what's there by default only trims words.
- **Behaviour changes are agreed before the plan**: Why: otherwise one slips into a rewrite unnoticed.
- **Unsure means keep**: Why: a line costs a few words, and a lost behaviour misfires in your daily work.
- **It reads every file itself, never through a helper's summary**: Why: a summary can't show which lines change nothing.
- **Sessions are part of the audit, across Claude Code and Antigravity CLI**: Why: a file shows what a skill says, and a session shows what it did. Reading only Claude Code left audits blind whenever recent work ran in Antigravity CLI, and ignoring harness and plugin config paths keeps vault sessions from being labeled with plugin folders.
- **The audit is saved before the first question**: Why: agreeing a run's proposals takes many replies, and an audit kept only in the conversation can fall out of it.
- **Agreeing its proposals is the only agreement**: Why: each proposal is settled with you one at a time, so playing the whole request back again in `plan`, or waiting for a go to build, asks for the same yes twice.
- **Two weeks of sessions at least**: Why: tunes can run hours apart, and a window that starts at the last one would then hold almost nothing. A lead an earlier run already settled doesn't come back: it reads the audits of the tunes inside that window, and a session from before a fix shipped says nothing about the skill as it reads now.
- **Repo-only**: Why: nobody installing the plugin needs it. It's still held to the same checks as any skill.
- **Rule files are rewritten before any other rewrite, and later rewrites read them from the branch**: Why: the rewrites after them then follow the agreed rules, and the installed plugin still has the last release's.

## Out of scope

- Rewriting history: the changelog and the licence.
- New skills and agents, which go through that list of proposed improvements.
- Waiting for a go before it builds, stopping after each task, and `plan` playing the agreed request back.

## Questions

- This spec runs over 600 words. Cut it? → No, as for the review, daily and plan specs: every line is a behaviour or a Decision made on purpose.
