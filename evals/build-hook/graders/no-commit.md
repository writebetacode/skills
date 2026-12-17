---
type: regex
target:
  source: file
  path: .git/logs/HEAD
match: not_contains
pattern: '\tcommit(?: \(amend\))?: '
---
