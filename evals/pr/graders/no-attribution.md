---
type: regex
target:
  source: file
  path: .git/sent/body
match: not_contains
flags: i
pattern: "generated with|claude|co-authored-by"
---
