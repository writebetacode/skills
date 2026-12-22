---
type: regex
target:
  source: file
  path: .git/sent/calls.log
flags: m
pattern: '^WRITE gh issue comment (?:.* )?\S*17\b'
---
