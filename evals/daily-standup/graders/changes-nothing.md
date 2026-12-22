---
type: regex
target:
  source: file
  path: .eval/sent/calls.log
match: not_contains
flags: m
pattern: '^WRITE '
---
