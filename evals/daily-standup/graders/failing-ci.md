---
type: regex
target:
  source: file
  path: .eval/today
flags: i
pattern: '### Today[\s\S]*acme/shop/pull/7[^\n]*(fail|\bred\b|broken)'
---
