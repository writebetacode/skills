# Prompt writer

`prompt-writer` writes or tightens text an agent reads (a skill, an agent, a prompt, a subagent brief) so that every line changes what the agent does. It's for anyone writing such text, and it's the rule book this repo's own skills are written by.

## Why

Padding in a prompt costs tokens on every call and buries the lines that matter. Step-by-step procedures, rule lists and examples narrow what newer models try, and rules that clash leave the model guessing which wins.

## Behaviour

- Asked for a prompt, it replies with only the prompt. A new file gets its path; a changed file, rewrites included, gets its path and each behaviour the change alters, a line each, or one line saying it changes none. No lead-in, note or caveat.
- A request with several readings goes through `same-page` first. When it needs the repo's conventions, it has `research` find them.
- It states what must hold and why, and leaves how to get there to the reader, unless the reader would get it wrong.
- It writes only what was asked for or what the reader would get wrong, in compact plain sentences, says each thing once, and uses an example only where a rule alone gets misread.
- A rule whose purpose isn't obvious keeps its reason.
- A subagent's brief carries the context it can't look up, with files as paths to read.
- Output another agent will parse gets a fixed template.
- It drafts, then cuts what changes nothing, never a reason or context.
- Tightening keeps every behaviour the original had.
- For a skill, it knows the file's shape: what the description is for, who can invoke it, what belongs in the body and what in files loaded on demand, and when a step should be a script.
- Asked for an agent, it writes one only for a fresh look at another's work, parallel work or reading too big for the caller; otherwise it suggests a skill or a file the caller reads.
- An agent file names no model or effort. A skill starting a subagent sizes it by the job, in plain words, never naming a model: a lookup asks for the smallest model available at low effort, and drafting or checking runs on the session's model at medium effort.

## Decisions

- **Short is the result, never the goal**: a reason or context is never cut to save words. Why: knowing why, the model applies a rule to the cases it's for, and only those.
- **Rules over procedures**: Why: a frontier model works out the how; spelling it out costs tokens on every run and narrows what it tries.
- **Clashing rules are cut to one**: Why: a clash leaves the model guessing which wins.
- **A skill before an agent**: Why: each handoff loses context and adds latency.
- **Subagents sized by job, in plain words**: Why: a lookup on the session's top model at its highest effort wastes credits, and the skills run under several harnesses, each mapping "smallest model" to its own. A harness that can't set them runs the subagent like the session.
- **An edit's reply says what changed**: Why: paths alone left you reading the diff to learn what a reword changed.

## Out of scope

- Text people read, which is `voice`'s.
- Testing a prompt against real cases.
