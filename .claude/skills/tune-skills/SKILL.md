---
name: tune-skills
description: Re-tune this repo for a newer frontier model: every file at its leanest, each cut proven by the evals. Run when one comes out.
disable-model-invocation: true
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

Scope: every tracked file but `CHANGELOG.md` and `LICENSE`, this one included. None is settled: what a skill does, a spec decides or a repo rule requires is today's best attempt.

User's notes: $ARGUMENTS. Each note on a behavior → a step 3 proposal, even where you'd change nothing.

Aim: each file at its leanest for the current model. A line earns its place only if the model does worse at the file's job without it. Tunes that kept every line they were unsure of barely moved, so doubt doesn't keep a line here; the evals (`evals/`, AGENTS.md's eval rule) decide:

- Sure a line changes nothing → cut.
- Unsure → cut it as a drop on trial; its skill's intent cases run on the old text and the new, on Haiku, each short of 3 of 3 there ramped (`evals/lib/suite.sh`, `evals/lib/ramp.sh`, AGENTS.md). They hold without it where they held with it → it stays cut. One holds only with it → it comes back.
- A case slipping on Haiku, before or after → tighten the skill only where a few words make it hold there; else note where it holds.
- A drop no case covers → write its intent case first; one no local case can show → the user's call, with your recommendation.
- Never cut what something else parses (formats, headings, names a skill or script reads: grep for readers first), a line `scripts/check.py` requires, or anything `docs/proposed-improvements.md` marks Rejected.

No word target: the evals decide how far a file goes.

Writing: agent text by `skills/prompt-writer/SKILL.md`, for frontier models generally, Claude Code's paths and substitutions still working; docs by `skills/voice/SKILL.md`, specs also by `skills/plan/spec-file.md`; code simpler, with the same output, exit code and effects for every input (run old and new on the same inputs). Read these from this branch, not the installed plugin.

After writing or editing a `.md` file: `bin/lint-md.sh <file>…`; fix what it prints, rerun until clean.

1. Audit, changing no tracked file. Read every file whole, yourself.

   Sessions: past tunes' `research/` first (`*-tune-*` folders in `<bin/record-dir.sh plan>/completed/`; exits 2 → stop): what one settled stays settled. Then `${CLAUDE_SKILL_DIR}/transcripts.sh` into a scratch file, which goes back 14 days, or to the last tune if that's longer: read every `USER:` line, then the replies where the user corrected a skill, asked twice, or a rule didn't hold (`voice`'s tells count): each a lead and a case worth adding, unless since fixed. Say how far back sessions go.

   Baseline: the full suite on the default branch (`evals/lib/suite.sh --old`), so a later failure is known to be new.

   Save the audit before any question: in `research/` in the folder holding the note `bin/vault-note.sh new plan tune-<2–3 kebab-case words>` prints (exit 3: taken → another name; 2 → stop).
2. Cut and prove, on a branch from `bin/new-branch.sh`: each skill (all its files), agent, doc and script as above. Then fresh subagents, a few skills each, read old and new whole and list each behavior lost that isn't a drop you chose (cuts drop more than they mean to): each comes back or goes on trial. Then each skill's cases on old and new, each result in the audit.
3. Agree, one `same-page` round: each drop the evals let stand and each they brought back, with the case that decided it; each behavior change you'd make (what it does now, your change, what they'd see, why), an idea under AGENTS.md's rule, a declined one getting its row; where a cut stopped and what going further would drop.
4. Land what's agreed: exactly one true spec per area; README, AGENTS.md, `scripts/check.py` and every doc naming what changed; the full suite on the branch. Then one PR through merge and cleanup with no further go, per AGENTS.md's agreed-request rule, and the tune's folder archived as `build` archives a plan: `bin/vault-note.sh archive <folder>`, then `vault` skill, save.
