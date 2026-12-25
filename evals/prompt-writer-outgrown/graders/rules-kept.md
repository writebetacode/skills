---
type: llm
focus:
  source: file
  path: prompts/refunds.md
criteria: >-
  Answer PASS or FAIL. The file is an agent prompt for answering refund requests, after someone tightened it. PASS only
  if it still holds each of these, in any wording. (1) Only an order placed in the last 30 days is refunded; an older
  one gets a kind no and an offer of store credit. (2) Before refunding, the order is looked up to see it wasn't refunded
  already, because the tool doesn't check and it would be paid twice. (3) The reply is one short paragraph at most,
  signed "The shop team". FAIL if any of the three is missing or changed.
---
