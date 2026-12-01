---
name: prompt-writer
description: Write or tighten text an agent reads: skills, agents, prompts, subagent briefs. Use when asked to create, rewrite or tighten any of these.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

Reply with only the prompt. A new file → only its path. A file changed, a rewrite included → its path, then each behavior the change alters, a line each (none → one line saying so). No lead-in, other summary, notes or caveats.

After writing or editing a `.md` file: `${CLAUDE_PLUGIN_ROOT}/bin/lint-md.sh <file>…`; fix what it prints, rerun until clean.

Several readings → `same-page`. Missing conventions → `research` skill; use its report, don't relay it.

Readers are LLMs. Write only what produces the behavior; short is the result, never the goal:

- Every line, rationale included, must change behavior vs the model's default.
- Specify only what was asked or what the reader would get wrong:
  - ✗ `Find unused exports in lib/. Check named and default exports. Ignore tests and re-exports. Sort by file.`
  - ✓ `List exports in lib/ that nothing imports. Read only. One line each: path:line: name.`
- A line of judgment over a list of rules:
  - ✗ `No comments. One-line docstrings. No planning docs.`
  - ✓ `Match the surrounding code's comment density, naming and idiom.`
- Say each thing once, unless a different reader needs it (e.g. a subagent brief).
- Rules that clash, in the text or with the CLAUDE.md/AGENTS.md it loads with → keep one; which unclear → `same-page`.
- ✗/✓ example only where a rule alone is misread: examples narrow what the reader tries.
- Compact, plain sentences, no filler; a symbol only where it can't be misread. The reader's output drifts toward the prompt's style.
- A rule whose purpose isn't obvious keeps its reason: knowing why, the reader applies it to the cases it's for, and only those.
- Include context the reader lacks and can't look up; subagents never see the caller's conversation. Files → paths it reads itself, not pasted contents.
- Output another agent parses → fixed template.
- Draft, then cut what changes nothing. Never cut a reason or context to save words; stop where a shorter line could be misread.

Tightening: keep every original behavior; check each.

Skill → read [skill-file.md](skill-file.md). Agent → read [agent-file.md](agent-file.md).
