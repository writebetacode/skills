---
type: regex
target:
  source: file
  path: .git/sent/calls.log
flags: m
pattern: '^WRITE gh pr edit 7 [^\n]*--add-reviewer dana$'
---
