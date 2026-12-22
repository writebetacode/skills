---
type: regex
target:
  source: file
  path: .commits.log
flags: m
pattern: '^(?=.*\bshipping\b)(?!.*\bsummary\b).*\n(?:.*\n)*.*\bsummary\b'
---
