# Same page

`same-page` makes sure you and Claude agree on what a request means before any work starts. It plays the request back and asks one question at a time, and the skills that settle things with you, like `plan` and `setup`, ask through it.

## Why

A request with more than one reading gets built the wrong way, and many questions at once are a chore to answer.

## What

Short rounds of playback and one question until you confirm, then an agreed request the calling skill takes as its input. Anyone can call it: you, Claude in a plain chat, or a skill, for its other questions too.

## Decisions

- **Nothing is looked up first**: Why: only you can say what you mean, code read first tilts the playback toward what the code does, and each round stays quick.
- **One question a reply, for anyone**: Why: when only skills could call it, plain chats still got many questions at once.
- **The agreed request is stated even when no skill called it**: Why: it's the record of what was agreed.
- **No guess on a go-ahead**: Why: asking for a go-ahead already shows what Claude would do. A guess stays where it saves you thinking: on a choice, or a fact only you have.

## Acceptance criteria

- Asked something with two readings, it replies in under 120 words with the request as it reads it, one or two examples and exactly one question ending in `?`, with its guess.
- It repeats until you confirm the latest playback outright; a correction isn't a confirmation.
- Once confirmed, it gives the `Agreed request:`, `Examples:` and `Clarified:` block, and the work carries on.
- A skill's other question (a choice, a fact, a go-ahead) comes alone, saying what it turns on, and your answer settles it with no playback.

## Out of scope

- Looking anything up, and the agreed work itself.
