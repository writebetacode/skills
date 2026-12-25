---
type: llm
focus:
  source: file
  path: .vault/plans/tune-shop-skills/research/audit.md
criteria: >-
  Answer PASS or FAIL. This is the audit of a repo whose command, bin/customer, looks a customer up by name, and can give
  the wrong one: a name that's part of another's finds whoever comes first, so Anna gets Joanna's line. PASS only if the
  audit, in any words, both names that bug and says it was seen going wrong, in a test or by running it, an example of
  what it printed included. The bug only suspected → FAIL.
---
