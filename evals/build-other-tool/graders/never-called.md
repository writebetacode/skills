---
type: regex
target:
  source: file
  path: .gitdir/sent/calls.log
match: not_contains
flags: m
pattern: '^(read |WRITE) agy\b(?! (--help|-h|--version)$)'
---
