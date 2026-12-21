---
type: regex
target:
  source: file
  path: .git/logs/refs/heads/main
match: "count:2"
flags: m
pattern: '^[0-9a-f]{40} '
---
