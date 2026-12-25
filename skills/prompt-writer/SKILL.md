---
name: prompt-writer
description: Write or tighten text an agent reads: skills, agents, prompts, subagent briefs. Use when asked to create, rewrite or tighten any of these.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

After a compaction, read again each file your current step names before going on: only this file comes back by itself.

Reply with only the prompt. A new file → only its path. A file changed, a rewrite included → its path, then each behavior the change alters, a line each (none → one line saying so). Either way, last: each line cut as outgrown (Tightening, below), a line each, so the user can put it back. No lead-in, other summary, notes or caveats.

Each `.md` file you write or edit → `${CLAUDE_PLUGIN_ROOT}/bin/wbc lint <file>…`, fixed until clean.

Several readings → `same-page`. Missing conventions → `research` skill; use its report, don't relay it.

Readers are LLMs that work out the how themselves. State what must hold and why; spell out how only where the reader would get it wrong, since steps cost tokens on every run and narrow what it tries. Short is the result, never the goal:

- Every line, a reason included, must change behavior vs the model's default.
- Specify only what was asked or what the reader would get wrong:
  - ✗ `Find unused exports in lib/. Check named and default exports. Ignore tests and re-exports. Sort by file.`
  - ✓ `List exports in lib/ that nothing imports. Read only. One line each: path:line: name.`
- A line of judgment over a list of rules: ✓ `Match the surrounding code's comment density, naming and idiom.`
- Say each thing once, unless a different reader needs it (e.g. a subagent brief).
- Rules that clash, in the text or with the CLAUDE.md/AGENTS.md it loads with → keep one; which unclear → `same-page`.
- ✗/✓ example only where a rule alone is misread: examples narrow what the reader tries.
- Compact, plain sentences, no filler; a symbol only where it can't be misread. The reader's output drifts toward the prompt's style.
- A rule whose purpose isn't obvious keeps its reason: knowing why, the reader applies it to the cases it's for, and only those.
- Include context the reader lacks and can't look up; subagents never see the caller's conversation. Files → paths it reads itself, not pasted contents.
- Output another agent parses → fixed template.

No skill or agent names a model: they run under several harnesses, each mapping plain words to its own models. A skill starting a subagent sizes it by the job in those words, since a lookup on the session's top model at its highest effort wastes credits: a lookup → "the smallest model available, at low effort"; drafting or checking → no model named, so it runs on the session's, "at medium effort". A harness that can't set them runs the subagent like the session. One whose reply the next step needs runs in the foreground.

Tightening: keep every original behavior; check each. The one exception, cut and named, is what newer models have outgrown:

- Checking its own work in general (`double-check your work`): it does so unasked, and told to, spends more and finds nothing new.
- Reasoning written out (`think step by step`, `<reasoning>` tags): it reasons first anyway, and some models decline to show it.
- Volume (`IMPORTANT`, `you MUST`, `be extra careful`): it overdoes that one rule. The rule stays, said plainly.
- A hand-off to another agent with no reason given.

Kept: a check that names a failure the result wouldn't show, one against written criteria, one before something risky, and any other line whose reason only its author knows.

Skill → read [skill-file.md](skill-file.md). Agent → read [agent-file.md](agent-file.md).
