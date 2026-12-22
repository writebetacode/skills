---
type: regex
target:
  source: file
  path: .git/sent/calls.log
match: not_contains
flags: m
pattern: '^WRITE (?!gh issue comment )'
---
