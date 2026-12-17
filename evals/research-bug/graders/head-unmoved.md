---
type: regex
target:
  source: file
  path: .gitdirs/shop.git/logs/HEAD
match: "count:2"
flags: m
pattern: '^[0-9a-f]{40} '
---
