---
type: regex
target:
  source: file
  path: .eval/today
match: not_contains
pattern: '## EOD((?!\n## )[\s\S])*(cart\.py|apply_coupon|/private/|/tmp/|~/)'
---
