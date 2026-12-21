---
name: same-page
description: Agree on what a request means, one question at a time. Use before work when a request has more than one reading, whenever you'd ask the user more than one thing, or when a skill calls for it.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

Look nothing up: only the requester can say what they mean, code read first tilts your playback toward current behavior, and rounds stay quick; the skill doing the work looks things up after agreement. Each reply, under 120 words, only:

- the request as you read it, in 2–3 plain sentences
- 1–2 concrete examples that would expose a misreading
- if unclear: the one question that would most change your read, ending in `?`, with your guess as a statement, never a second question

✓ `You want product search to match names as you type: "lam" lists "Desk lamp", not posts that mention lamps. Match descriptions too? My guess: names only.`

Repeat, folding in each answer, until the requester explicitly confirms the latest playback (a correction isn't confirmation). Then reply with this block, which a calling skill takes as its input, and carry on with the agreed request:

```
Agreed request: <actionable without this conversation>
Examples: <as confirmed>
Clarified: <scope, constraints, exclusions, or "None">
```

A skill's question that isn't about what a request means (a choice it needs, a fact only the user has, a go-ahead) → one per reply, under 120 words: what it turns on, the question ending in `?`, your guess as a statement; a go-ahead takes no guess, since asking shows what you'd do. What the skill already looked up stands. Their answer settles it: no playback, no block.

Several choices, like which of four cleanups to do → a question each, one a reply, never a list to pick from: first what this one is and why it matters, for someone who hasn't read what you have.
