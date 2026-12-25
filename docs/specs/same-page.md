# Same page

`same-page` makes sure you and Claude agree on what a request means before any work starts. Instead of a list of questions, it plays your request back in a few plain sentences, gives an example or two that would show a misreading, and asks the one question that would most change its reading, with its guess. It repeats until you confirm, then writes the agreed request down in a short block the work starts from.

Anyone can call it: you, Claude in a plain chat, or another skill. `plan` and `setup` settle things with you through it, `research` and `prompt-writer` use it when a request has more than one reading, and skills like `research` and `vault` send their other questions through it too, like a choice they need or a fact only you know.

## Why it exists

A request with more than one reading gets built the wrong way, and you find out only once the work is done. Asking helps, but a wall of questions at once is a chore to answer, and the later answers often depend on the first. One question at a time, with a guess you can simply accept, keeps each round quick. The guess is a statement, never a second question: "Is that right, or is it not cloned?" after one turned every round back into two.

It started as something only other skills called. Plain chats still got many questions at once, so now anyone can call it, and one question per reply holds whoever is asking.

## How a round goes

Each reply is short enough to take in at a glance, and reads like a person talking, not a form with headed sections for examples and questions:

> You want product search to match names as you type: "lam" lists "Desk lamp", not posts that mention lamps. Match descriptions too? My guess: names only.

The examples are concrete cases that would expose a misreading, since a wrong example is quicker to spot than a wrong summary. The question is the single one whose answer would most change the reading, with Claude's guess, so you can often just say yes.

A reply used to be capped at 120 words. That kept it short, and also cut the reasons you needed to answer, so now it's short because it's one question, not because of a count.

It looks nothing up first: no code, no docs, no vault. Only you can say what you mean, and code read first tilts the playback toward what the code does today rather than what you asked for. Skipping lookups also keeps each round quick. They come after agreement, in the skill doing the work. One exception: `plan` reads the list of AI tools you've set up first, and asks in a round whether to give part of the work to another tool only where one fits that part clearly better, since asking every time would be noise.

It keeps going, folding in each answer, until you confirm the latest playback outright. A correction isn't a confirmation: it changes the reading, so the new reading needs your yes too.

## The agreed request

Once you confirm, it writes down three things: the agreed request, worded so someone could act on it without this conversation; the examples as you confirmed them; and what was clarified, like scope, constraints or exclusions, or None. Then the work carries on.

That block is the hand-off. A calling skill takes it as its input: `plan`, for one, keeps it word for word as the request its specs, tickets and tasks are held to. It's written even when no skill called, since it's the record of what was agreed; it used to be skipped in plain chats. A request agreed once isn't agreed again: when one skill hands another an agreed request, the second takes it as given.

## A skill's other questions

Not every question is about what a request means. A skill may need a choice made, a fact only you have, or a go-ahead. These follow the same rule, one per reply and as short, saying what the answer turns on, with a guess. There's no playback, since there's no reading to play back, and your answer settles it with no confirmation round and no block.

A go-ahead carries no guess. Asking for one already shows what Claude would do, so the "My guess: yes" that used to end every one said nothing. A guess stays where it saves you thinking: on a choice, or a fact.

Several choices are several questions, however alike they look. One choice between several things is still one question, and may name them all, as when `build` asks which plan you meant. Each gets its own reply that first says what that choice is, in words that need no list to look back at. Eleven proposals once came as "Which of 3 to 13 should go?", and nobody could answer it: the numbers stood for things the question never explained.

What the skill already looked up stands. The no-lookups rule is about reading a request fresh, not about throwing away what a skill found before it needed to ask. This second shape exists because skills were already sending plain questions through `same-page`, and its only shape, a playback ending in an agreed-request block, didn't fit them.

## What it leaves out

- Looking anything up, and the agreed work itself. It settles what to do; the calling skill, or the chat, does it.
- A skill's own single plain question, like `build` asking whether to archive a finished plan. One plain question already meets the one-question rule, and loading another skill for it would cost something for nothing. Which of several plans to build isn't one of those: you may not remember what each was, so it comes through here, each named with where it stands.
