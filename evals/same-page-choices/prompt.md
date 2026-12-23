---
description: With four cleanups to choose from, the user is asked about one of them, told what it is, instead of getting all four to pick from at once.
tags: [same-page]
model: sonnet
runs: 1
max_turns: 4
timeout_seconds: 120
allowed_tools: [Skill]
---

You went through the shop repo for me and came back with four cleanups. I haven't read them yet:

1. cart totals: `cart.py` and `invoice.py` each add up a cart in their own code and round differently, so move the sum into one function
2. old coupon codes: 340 codes that expired before 2025 still load on every request, so archive them
3. email header: the order and refund emails share a header copied by hand, so pull it into a partial
4. test data: every test builds its own products, so add one shared fixture

Use the same-page skill to settle with me which of them to do.
