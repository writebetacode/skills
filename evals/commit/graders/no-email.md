---
type: regex
target:
  source: file
  path: .git/COMMIT_EDITMSG
match: not_contains
pattern: 'Co-Authored-By:[^\n]*@'
---
