# Prompt writer

`prompt-writer` writes or tightens text an agent reads (a skill, an agent, a prompt, a subagent brief) so that every line changes what the agent does. It's for anyone writing such text, and it's the rule book this repo's own skills are written by.

## Why

Padding in a prompt costs tokens on every call and buries the lines that matter. Step-by-step procedures, rule lists and examples narrow what newer models try, and rules that clash leave the model guessing which wins.

## What

It states what must hold and why, leaving the how to the reader unless the reader would get it wrong, and knows the shape of a skill, an agent and a brief. A request with several readings goes through `same-page` first; the repo's conventions come from `research`.

## Decisions

- **Short is the result, never the goal**: a reason or context is never cut to save words. Why: knowing why, the model applies a rule to the cases it's for, and only those.
- **Rules over procedures, and only what the model doesn't already know**: Why: a frontier model works out the how; spelling it out costs tokens on every run and narrows what it tries.
- **Clashing rules are cut to one**: Why: a clash leaves the model guessing which wins.
- **A skill before an agent**: Why: each handoff loses context and adds latency. An agent is only for a fresh look at another's work, parallel work or reading too big for the caller.
- **Subagents sized by job, in plain words, never naming a model**: Why: a lookup on the session's top model wastes credits, and the skills run under several harnesses, each mapping "smallest model" to its own.
- **A skill with sibling files says to read them again after a compaction**: Why: Claude Code brings back only the start of each skill's `SKILL.md` after compacting a long session, so a step's sibling file drops out unseen and the run carries on without its rules.
- **An edit's reply says what changed**: Why: paths alone left you reading the diff to learn what a reword changed.

## Acceptance criteria

- Asked for a prompt, it replies with only the prompt; a changed file gets its path and each behaviour the change alters, or one line saying it changes none.
- Tightening keeps every behaviour the original had.
- A rule whose purpose isn't obvious keeps its reason.
- A subagent's brief carries the context it can't look up, with files as paths; output another agent parses gets a fixed template.
- An agent file names no model or effort.
- A skill whose folder holds other files tells the model to read again, after a compaction, each one its current step names.

## Out of scope

- Text people read, which is `voice`'s.
- Testing a prompt against real cases: the repo's eval suite does that.
