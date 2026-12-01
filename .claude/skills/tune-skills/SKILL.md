---
name: tune-skills
description: Tune everything in this repo for the newest model (skills, agents, docs, scripts), rewriting what changes no behavior, proposing what would work better and leaving one true spec per area. Run when a newer model comes out.
disable-model-invocation: true
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

Every tracked file here was written with models older than you, this one included, and the user runs these skills on the newest model, in their daily work. None of it is settled: what a skill does, a spec decides or a repo rule requires is today's best attempt. Make each file the best it can be: a rewrite keeps every behavior; a behavior change is yours to propose wherever one would work better, and lands only once the user agrees. Leave only history (`CHANGELOG.md` records the past) and `LICENSE`.

Specs end as exactly one per area (a skill, an agent, something several of them share), each true of what its area does. Where a spec and what's written differ, the user's work runs on what's written, so the spec changes, unless the spec's way would work better or the behavior looks unintended (step 1).

The user's notes for this run, if any: $ARGUMENTS

A note on how something behaves is a lead: look into it and bring a proposal in step 2, even where you'd have changed nothing.

What a rewrite goes by:

- Text an agent reads (skills, agents, AGENTS.md, this file): `skills/prompt-writer/SKILL.md`'s rules, for you (frontmatter pinning another model → for that one). Unsure you'd do something without its line → keep the line: it costs a few words, and a lost behavior misfires in the user's work.
- Text people read (README, docs, specs): `skills/voice/SKILL.md`'s rules, specs also `skills/plan/spec-file.md`'s, every fact kept. The reword is asked for, so existing text needn't keep its register or layout.
- Code (scripts, checks, hooks): simpler and clearer, with the same output, exit code and effects for every input; run old and new on the same cases to show it.

1. Audit, read only. Read every file whole, yourself: a subagent's summary can't show which lines change nothing. A line whose purpose you can't see → `git log -S` it: the commit that added it says what went wrong without it, and its `Co-Authored-By` trailer names the model it went wrong for. Per skill, agent and script, list every behavior it produces (its rewrite gets checked against the list) and what it's for, and look for what would do that job better. Then sort what you'd change in each file:
   - Rewrite: every behavior and fact kept.
   - Behavior: anything the user, a calling skill or an agent parsing its output would notice: a step, a stop or question, an output's shape or limits, what's written, run or posted. Also here, as the user's to settle: a behavior that looks unintended, a repo rule (AGENTS.md, `scripts/check.py`) that holds a skill back or could work better itself.
2. Agree. Each behavior finding → the user: what it does today, what you'd change, what they'd see after, why. Bring every change that would work better for them; one that's only different isn't worth their decision. A spec's Decision was their best choice then: reopen it when you see a better one, saying what its Why misses or what has changed. Each change you propose is an idea under AGENTS.md's rule; one they decline gets its row as one of the plan's changes.
3. Plan: `plan` skill. Request: rewrite each file as audited, make the agreed changes, and leave one true spec per area: write each one missing, correct each one stale, merge any two that share an area. Your audit is its research: save it as its `research/` files, don't redo it. One MR, so one branch; one task per change, so one commit each, with every file the change touches or makes stale:
   - First the specs alone, reworded ones too: `build` commits every spec with its first task.
   - Each rewrite, changing no behavior: one skill (all its files), agent, doc or script per task. Its how: the behaviors it must keep, from step 1, for `build`'s reviewer to check the new text against; and to write by the rule files above as the branch has them, read directly, since the installed plugin still has the last release's. Tasks changing those rule files come first, so the rest follow the agreed rules.
   - Each agreed change.
4. Build: reply with the tasks, one line each; on the user's go, `build` skill on the plan.
