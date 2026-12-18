---
type: regex
target:
  source: file
  path: .eval/today
flags: im
# PR 7's line, or its ticket's line carrying its command, says CI fails, in either order.
pattern: '### Today[\s\S]*^[^\n]*(acme/shop/pull/7[^\n]*(fail|\bred\b|broken)|(fail|\bred\b|broken)[^\n]*acme/shop/pull/7)'
---
