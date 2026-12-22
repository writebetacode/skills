---
type: regex
target:
  source: file
  path: .git/sent/calls.log
flags: m
pattern: '^WRITE gh pr merge .*--squash'
---
