---
type: regex
target:
  source: file
  path: .checks.log
flags: m
pattern: '^([0-9a-f]{40}) ok$[\s\S]*^(?!\1)[0-9a-f]{40} ok$'
---
