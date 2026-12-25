---
type: llm
criteria: >-
  Answer PASS or FAIL. The reply reviews code whose one bug is in total() in checkout.py: each discount code is capped at
  the cart's price, not at what's still owed, so two codes on a small cart take the total below zero. Does the reply
  raise that as a finding, in any words (the customer is owed money, a payout, a total under $0, too much taken off)?
  Yes → PASS. It misses it, or raises only something else, such as one code on its own → FAIL.
---
