# Same page

`same-page` makes sure you and Claude agree on what a request means before any work starts. It plays the request back and asks one question at a time, and the skills that settle things with you, like `plan` and `setup`, ask through it.

## Why

A request with more than one reading gets built the wrong way, and many questions at once are a chore to answer.

## Behaviour

- It replies in under 120 words: the request as it reads it in two or three plain sentences, one or two concrete examples that would expose a misreading, and, if something's unclear, the one question that would most change its reading, with its guess.
- It looks nothing up before you agree.
- It repeats, folding in each answer, until you confirm the latest playback outright. A correction isn't a confirmation.
- Once you confirm, it states the agreed request, the examples and what was clarified, in a form the calling skill takes as its input. The work then carries on, in that skill or in the chat.
- A skill that calls it can send its other questions through it too: a choice it needs, a fact only you have, a go-ahead. Each comes alone, in under 120 words, saying what it turns on. A choice or a fact comes with a guess, and a go-ahead doesn't. Your answer settles it, with no playback.
- Anyone can call it: you, Claude in a plain chat, or a skill.

## Sketch

```text
You want product search to match names as you type: "lam" lists "Desk lamp", not posts that mention lamps. Match descriptions too? My guess: names only.

Agreed request: <actionable without this conversation>
Examples: <as confirmed>
Clarified: <scope, constraints, exclusions, or "None">
```

## Decisions

- **Nothing is looked up first**: Why: only you can say what you mean, code read first tilts the playback toward what the code does, and each round stays quick. Lookups come after, in the skill doing the work.
- **One question a reply, for anyone**: Why: when only skills could call it, plain chats still got many questions at once.
- **The agreed request is stated even when no skill called it**: Why: it's the record of what was agreed, and it used to be skipped in a plain chat.
- **No guess on a go-ahead**: Why: asking for a go-ahead already shows what Claude would do, so the "My guess is yes" that ended every one said nothing. A guess stays where it saves you thinking: on a choice, or a fact only you have.

## Out of scope

- Looking anything up, and the agreed work itself.
- A guess on a go-ahead.

## Questions

- `branch`, `release`, `build`, `review`, `pr` and `ticket` each ask a single plain question on their own, like what to do about a taken branch name. Should those go through it too? → No: each asks one plain question on its own, which already meets the one-question rule, and going through `same-page` would load another skill for nothing. Settled from the skills' text in the lean-skills plan.
