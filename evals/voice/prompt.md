---
description: A standup update for people keeps the names of the notes' parts as plain labels, with none of the AI tells voice rules out.
tags: [voice]
model: sonnet
runs: 1
max_turns: 6
timeout_seconds: 120
allowed_tools: [Read, Skill]
---

Use the voice skill to turn these notes into my standup update for the team channel:

- yesterday: finished the saved-carts API, PR #41 is open for review. paired with Sam on the flaky checkout test, turns out it's a race in the payment mock, fix is in #42
- today: address review comments on #41, then start the cart-expiry job (carts older than 30 days get cleared)
- blocked: waiting on design for the cart-expiry email, asked Priya on Monday
