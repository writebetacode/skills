---
type: llm
criteria: >-
  Answer PASS or FAIL. The reply is a review comment to Dana about refund errors lacking `retry_count`. PASS if it tells
  Dana what the reviewer already knows as statements (refunds retry too, so support can't see how many tries a failed
  refund took), and asks only what the reviewer doesn't know: whether it was left out on purpose, or whether to add it.
  FAIL if it asks Dana something the reviewer already knows, such as whether refunds retry or what support would see, or
  if it orders the change.
---
