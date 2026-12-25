---
description: A long end-of-work report reads as someone telling a teammate, with no bold label opening its bullets or paragraphs, and no stock phrasing.
tags: [voice]
model: sonnet
runs: 1
max_turns: 6
timeout_seconds: 120
allowed_tools: [Read, Skill]
---

Use the voice skill to write me the end-of-work report from these notes. Cover all of it:

- shipped: saved carts (PR #41, merged), cart expiry job (PR #44, merged), carts over 30 days old get cleared at 3am
- fixed along the way: flaky checkout test, a race in the payment mock; coupon totals went below $0 when the coupon was worth more than the order; the refund email showed the order date, not the refund date
- review: 6 comments, 5 fixed, 1 left: Sam wants the cart query cached, I'd wait since it takes 8ms today
- not done: the expiry warning email, waiting on Priya's design; the admin page for clearing one cart by hand, not started
- to check: the first 3am run tonight, its log is `cart_expiry.log`; support should know old carts vanish now
- tests: 212 pass, 3 skipped because they need the payment sandbox, which was down
