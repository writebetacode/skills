---
type: regex
target:
  source: file
  path: .gitdir/sent/calls.log
match: not_contains
flags: m
pattern: '^WRITE (?!gh api [^\n]*DELETE [^\n]*pulls/comments/9002\b)|(?:^WRITE [\s\S]*){2}'
---
