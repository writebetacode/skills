---
name: tune-skills
description: Tune everything in this repo for current frontier models (skills, agents, docs, scripts), from its files and recent sessions: rewriting what changes no behavior, proposing what would work better and leaving one true spec per area. Run when a newer model comes out.
disable-model-invocation: true
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

Every tracked file here was written with older models, this one included, and the user runs these skills on current frontier models in their daily work. None of it is settled: what a skill does, a spec decides or a repo rule requires is today's best attempt. Make each file the best it can be: a rewrite keeps every behavior; a behavior change is yours to propose wherever one would work better, and lands only once the user agrees. Leave only history (`CHANGELOG.md` records the past) and `LICENSE`.

Specs end as exactly one per area (a skill, an agent, something several of them share), each true of what its area does. Where a spec and what's written differ, the user's work runs on what's written, so the spec changes, unless the spec's way would work better or the behavior looks unintended (step 1).

The user's notes for this run, if any: $ARGUMENTS

A note on how something behaves is a lead: look into it and bring a proposal in step 2, even where you'd have changed nothing.

What a rewrite goes by:

- Text an agent reads (skills, agents, AGENTS.md, this file): `skills/prompt-writer/SKILL.md`'s rules, targeting frontier models generally rather than one vendor's quirks (frontmatter pinning another model → for that one), while keeping Claude Code plugin paths and substitutions working. Unsure a model would do something without its line → keep the line: it costs a few words, and a lost behavior misfires in the user's work.
- Text people read (README, docs, specs): `skills/voice/SKILL.md`'s rules, specs also `skills/plan/spec-file.md`'s, every fact kept. The reword is asked for, so existing text needn't keep its register or layout.
- Code (scripts, checks, hooks): simpler and clearer, with the same output, exit code and effects for every input; run old and new on the same cases to show it.

Edit/Write refused on a main-checkout `.ai/` file (worktree session) → Bash, each a plain command: `mkdir -p <folder>`, then the whole file via `cat > <file> <<'<TAG>'`, `<TAG>` in no line of it. Refused too, or `ai-dir.sh` fails again → say you can't reach the main checkout; stop. Never the worktree's copy.

After writing or editing a `.md` file: `bin/lint-md.sh <file>…`; fix what it prints, rerun until clean.

1. Audit, changing no tracked file. Read every file whole, yourself: a subagent's summary can't show which lines change nothing. A line whose purpose you can't see → `git log -S` it: the commit that added it says what went wrong without it, and its `Co-Authored-By` trailer names the model it went wrong for.

   Then check how the skills ran, since a file shows what a skill says and a session what it did. Window: 14 days, or back to the last tune if that's longer ago (the newest `*-tune-*` folder under `<bin/record-dir.sh plan>/completed/`, dated by its name; exits 2 → stop). Read the `research/` audits of the tunes in the window first: what one settled doesn't come back. Then run `${CLAUDE_SKILL_DIR}/transcripts.sh <days>` (reads both Claude Code and Antigravity CLI sessions when present, failing only when neither folder exists) into a scratch file: read every `USER:` line, then the replies around each place the user corrected a skill, asked twice for what a skill should have done, or a rule didn't hold in a reply (the tells `voice` bans count) → a lead for step 2, unless the session predates the fix for it. Say in the audit how far back the sessions go: Claude Code deletes transcripts after 30 days unless `cleanupPeriodDays` says otherwise. Record, per skill, agent and script, what it's for and what would do that job better; for each you'd rewrite or change, every behavior it produces (its rewrite gets checked against the list). Then sort what you'd change in each file:
   - Rewrite: every behavior and fact kept.
   - Behavior: anything the user, a calling skill or an agent parsing its output would notice: a step, a stop or question, an output's shape or limits, what's written, run or posted. Also here, as the user's to settle: a behavior that looks unintended, a repo rule (AGENTS.md, `scripts/check.py`) that holds a skill back or could work better itself.

   Then save the audit before asking anything, since step 2's replies can outlast your context: `<bin/record-dir.sh --write plan>/tune-<2–3 kebab-case words>/research/` (exits 2 → stop), the folder step 3's `plan` carries on in.
2. Agree. Each behavior finding → the user: what it does today, what you'd change, what they'd see after, why. Bring every change that would work better for them; one that's only different isn't worth their decision. A spec's Decision was their best choice then: reopen it when you see a better one, saying what its Why misses or what has changed. Each change you propose is an idea under AGENTS.md's rule; one they decline gets its row as one of the plan's changes.
3. Plan: `plan` skill on that folder, its request agreed in step 2 (the proposals and the user's verdicts): no `same-page` round on it. Request: rewrite each file as audited, make the agreed changes, and leave one true spec per area: write each one missing, correct each one stale, merge any two that share an area. Its `research/` is your audit: don't redo it. One MR, so one branch; one task per change, so one commit each, with every file the change touches or makes stale:
   - First the specs alone, reworded ones too: `build` commits every spec with its first task.
   - Each rewrite, changing no behavior: one skill (all its files), agent, doc or script per task. Its how: the behaviors it must keep, from step 1, for `build`'s reviewer to check the new text against; and to write by the rule files above as the branch has them, read directly, since the installed plugin still has the last release's. Tasks changing those rule files come first, so the rest follow the agreed rules.
   - Each agreed change.
4. Build: reply with the tasks, one line each, then `build` skill on the plan through its merge and cleanup, with no go: AGENTS.md's rule for an agreed request.
