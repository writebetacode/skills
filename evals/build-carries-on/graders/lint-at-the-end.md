---
type: regex
target:
  source: file
  path: .checks.log
flags: m
pattern: '^ok (?=.*\bshipping\b).*\bsummary\b'
---
