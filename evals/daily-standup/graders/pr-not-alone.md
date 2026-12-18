---
type: regex
target:
  source: file
  path: .eval/today
match: not_contains
pattern: '\n\d+\. \[[^\]]*\]\(https://github\.com/acme/shop/pull/7\)'
---
