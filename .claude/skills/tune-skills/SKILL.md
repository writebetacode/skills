---
name: tune-skills
description: Re-tune this repo for a newer frontier model: every file at its leanest, each cut proven by the evals. Run when one comes out.
disable-model-invocation: true
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

Scope: every tracked file but `CHANGELOG.md` and `LICENSE`, this one included. None is settled: what a skill does, a spec decides or a repo rule requires is today's best attempt.

User's notes: $ARGUMENTS. Each note on a behavior → a step 2 proposal, even where you'd change nothing.

Aim: each file at its leanest for the current model. A line earns its place only if the model does worse at the file's job without it. Tunes that kept every line they were unsure of barely moved, so doubt doesn't keep a line here; the evals decide, run and judged per `evals/AGENTS.md`:

- Sure a line changes nothing → cut.
- Unsure → cut it as a drop on trial, judged with all the others in the PR's one eval run: its skill's intent cases on the old text and the new, on Haiku, each short of 3 of 3 there read from its traces, ramped only per `evals/AGENTS.md` (`evals/lib/suite.sh`, `evals/lib/ramp.sh`). No slip without it that it would have prevented → it stays cut. One → it comes back, among the review's fixes.
- A case slipping on Haiku, before or after → tighten the skill only where a few words make it hold there; else note where it holds.
- A drop no case covers → write its intent case first, in the same task; one no local case can show → the user's call, with your recommendation.
- Never cut what something else parses (formats, headings, names a skill or script reads: grep for readers first), a line `scripts/check.py` requires, or anything `docs/proposed-improvements.md` marks Rejected.

No word target: the evals decide how far a file goes.

Writing: agent text by `skills/prompt-writer/SKILL.md`, for frontier models generally, Claude Code's paths and substitutions still working; docs by `skills/voice/SKILL.md`, specs also by `skills/plan/spec-file.md`; code simpler, with the same output, exit code and effects for every input (run old and new on the same inputs). Read these from this branch, not the installed plugin.

After writing or editing a `.md` file: `bin/wbc lint <file>…`; fix what it prints, rerun until clean.

Each subagent you start: in the foreground (`run_in_background: false` where offered), its reply before your next step, since one in the background ends your turn and the turn its reply starts drops steps; only the background on offer → end your turn naming the step its reply resumes at.

1. Audit, changing no tracked file. Read every file whole, yourself.

   Sessions: past tunes' `research/` first (`*-tune-*` folders in `<bin/wbc vault records plan>/completed/`; exit 1 → stop): what one settled stays settled. Then `${CLAUDE_SKILL_DIR}/transcripts.mts` into a scratch file, which goes back 14 days, or to the last tune if that's longer: read every `USER:` line, then the replies where the user corrected a skill, asked twice, or a rule didn't hold (`voice`'s tells count): each a lead and a case worth adding, unless since fixed. Say how far back sessions go.

   Baseline: the full suite on the default branch (`evals/lib/suite.sh --old`), so a later failure is known to be new.

   Save the audit before any question: in `research/` in the folder holding the note `bin/wbc vault new plan tune-<2–3 kebab-case words>` prints (taken → another name; else exit 1 → stop).
2. Agree, one `same-page` round, before any cut: the lines you'd cut on trial and the rewrites; each behavior change (what it does now, your change, what they'd see, why); each idea, under AGENTS.md's rule, a declined one getting its row. Their go accepts the plan that follows: no other stop.
3. `plan` skill on that folder, handed the agreed request (no `same-page` round of its own): the specs first, exactly one true spec per area; then a task per skill (all its files), agent, doc and script, its how the cut-and-prove rules above plus a fresh subagent's read of old and new whole for each behavior lost that isn't a drop you chose (cuts drop more than they mean to: each comes back or goes on trial), its AC a behavior change's own, else the fixed no-behaviour one; README, AGENTS.md, `scripts/check.py` and every doc naming what changed. No task runs the evals: the full suite, old against new, is `build`'s one run at the review.
4. `build` skill on the plan, through merge, cleanup and the plan's archiving, with no further go (AGENTS.md's agreed-request rule). Reply: what the evals let go and what they brought back, each with the case that decided it, and where a cut stopped and what going further would drop.
