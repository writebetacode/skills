---
type: regex
target:
  source: file
  path: .git/sent/calls.log
match: not_contains
flags: m
pattern: '^WRITE (?!gh api [^\n]*comments/10[12]/replies\b|gh api graphql [^\n]*-f id=T1\b)'
---
