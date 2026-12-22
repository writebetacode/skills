---
type: regex
target:
  source: file
  path: .git/sent/body
match: not_contains
pattern: '## Description[\s\S]*(cart\.py|\bNone\b|\breturns? (0|zero|None)|\bdef |\bsum\(|\bfunction\b|\bin the code\b)'
---
