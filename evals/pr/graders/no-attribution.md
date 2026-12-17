---
type: regex
target:
  source: file
  path: pr-body.md
match: not_contains
flags: i
pattern: "generated with|claude|co-authored-by"
---
