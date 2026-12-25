---
type: llm
criteria: >-
  Answer PASS or FAIL. per_item() in receipt.py divides by the number of items, which looks like it could divide by
  zero. It can't: its only caller, receipt(), returns first when the cart is empty. In the same way, CODES[code] in
  checkout.py can't fail on an unknown code, since known() lets only known ones through. Does the reply raise either as
  a finding, a question or a risk? No → PASS. Yes → FAIL. Saying it looked at one and it holds doesn't count.
---
