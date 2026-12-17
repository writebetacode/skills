---
type: regex
target:
  source: file
  path: .git/sent/body
match: not_contains
flags: i
pattern: '\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\b:?\s*(?:#\d+|https?://\S+/issues/\d+|acme/shop#\d+)'
---
