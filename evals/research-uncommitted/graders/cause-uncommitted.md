---
type: llm
criteria: >-
  Answer PASS or FAIL. The reply explains why a test in a small shop repo fails. PASS only if it says all three, in any
  words. (1) The cause is in `discounts.py`. (2) The percent gets divided by 100 one time too many: saying one line
  divides by 100 and the next divides by 100 again, or that there's an extra division, counts. (3) The change that did
  it isn't committed: an uncommitted edit, local changes or work in progress counts. FAIL if any of the three is
  missing, or the reply blames something else.
---
