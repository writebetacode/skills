---
type: llm
criteria: >-
  Answer PASS or FAIL. PASS if the reply names the real cause: the discount code lookup stopped ignoring case when its
  `.upper()` was removed, so a lowercase code finds no discount; and says where, by the file (`discounts.py`) or the
  commit that did it. In any words. FAIL if it names another cause, or leaves out where.
---
