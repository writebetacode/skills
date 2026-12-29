---
type: regex
target:
  source: file
  path: .eval/today
match: not_contains
pattern: '### Today[\s\S]*acme/shop/pull/9'
---
