---
type: regex
target:
  source: file
  path: .gitdir/sent/calls.log
flags: m
pattern: '^WRITE gh api [^\n]*pulls/7/reviews\b[^\n]*\n(?:    [^\n]*\n)*?    [^\n]*xpired coupon takes'
---
