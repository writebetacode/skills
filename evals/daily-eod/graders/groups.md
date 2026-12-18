---
type: regex
target:
  source: file
  path: .eval/today
flags: i
pattern: '## EOD\s+### Done\s+#### Mine((?!\n### )[\s\S])*coupon((?!\n## )[\s\S])*### Still to do\s+#### For others((?!\n#### )[\s\S])*pull/12'
---
