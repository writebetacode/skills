---
type: regex
target:
  source: file
  path: .eval/today
flags: i
pattern: '## EOD[\s\S]*### Done((?!\n### )[\s\S])*coupon'
---
