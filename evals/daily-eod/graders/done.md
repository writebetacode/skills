---
type: regex
target:
  source: file
  path: .eval/today
flags: i
pattern: '## EOD[\s\S]*### Done((?!###)[\s\S])*coupon'
---
