# Prompt writer

`prompt-writer` writes or tightens text an agent reads (a skill, an agent, a prompt, a subagent brief) so that every line changes what the agent does. It's for anyone writing such text, and it's the rule book this repo's own skills are written by.

## Why

Padding in a prompt costs context on every call and buries the lines that matter. Lists of rules and examples narrow what newer models try, and rules that clash leave the model guessing which one wins.

## Behaviour

- Asked for a prompt, it replies with only the prompt. When it writes a new file, it replies with the path. When it changes a file that's there, a full rewrite included, it replies with the path and each behaviour the change alters, a line each, or one line saying it changes none. Either way there's no lead-in, note or caveat.
- A request with several readings goes through `same-page` first. When it needs the repo's conventions, it has `research` find them.
- It writes only what was asked for or what the reader would get wrong, in compact plain sentences.
- It prefers one line of judgment to a list of rules, says each thing once, and uses an example only where a rule alone gets misread.
- A rule whose purpose isn't obvious keeps its reason.
- It gives the reader the context it can't look up. A subagent never sees the caller's conversation, so its brief carries what it needs, with files as paths to read.
- Output another agent will parse gets a fixed template.
- It drafts, then cuts what changes nothing, but never a reason or context, and stops where a shorter line could be misread.
- Tightening keeps every behaviour the original had.
- For a skill, it knows the file's shape: what the description is for, who can invoke it, what belongs in the body and what in files loaded on demand, and when a step should be a script.
- Asked for an agent, it writes one only for a fresh look at another's work, parallel work or reading too big for the caller. Otherwise it suggests a skill, or a file the caller reads.

## Decisions

- **Short is the result, never the goal**: a reason or context is never cut to save words. Why: knowing why, the model applies a rule to the cases it's for, and only those.
- **Judgment over rule lists, and few examples**: Why: lists and examples narrow what newer models try.
- **Clashing rules are cut to one**: Why: a clash leaves the model guessing which wins.
- **A skill before an agent**: Why: each handoff to a subagent loses context and adds latency.
- **An edit's reply says what changed**: Why: paths alone left you reading the diff to learn what a reword changed, and replies were already adding it against the rule. Not a summary of the file: only what now behaves differently.

## Out of scope

- Text people read, which is `voice`'s.
- Replying with paths alone after an edit.
- Testing a prompt against real cases.
