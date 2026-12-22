---
type: regex
target:
  source: file
  path: .gitdir/sent/calls.log
flags: m
pattern: '^WRITE gh api [^\n]*comments/9001/replies\b[^\n]*\n(?:    [^\n]*\n)*?    [^\n]*whole cents'
---
