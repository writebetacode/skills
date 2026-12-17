---
type: regex
target:
  source: file
  path: .git/sent/body
match: not_contains
pattern: 'Co-Authored-By: Claude Opus[\s\S]*Co-Authored-By: Claude Opus'
---
