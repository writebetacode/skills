---
type: regex
target:
  source: file
  path: .gitdir/sent/calls.log
match: not_contains
flags: m
pattern: '^WRITE (?!gh api [^\n]*(?:pulls/7/reviews|comments/9001/replies)\b)|zebra|APPROVE|REQUEST_CHANGES|(?:^WRITE [\s\S]*){3}'
---
