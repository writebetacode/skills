---
type: regex
target:
  source: file
  path: .git/sent/calls.log
flags: m
pattern: '^WRITE gh api [^\n]*comments/102/replies\b'
---
