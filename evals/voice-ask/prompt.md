---
description: A question for a teammate gets asked plainly, with what you noticed and why it matters, and no preamble before the ask.
tags: [voice]
model: sonnet
runs: 1
max_turns: 6
timeout_seconds: 120
allowed_tools: [Read, Skill]
---

Use the voice skill to word a review comment asking Dana about this in her PR:

- she added `retry_count` to the payment error responses but not to the refund error responses
- refunds retry too, so support can't tell how many tries a failed refund took
- maybe she left it out on purpose, I want to check before asking for a change
