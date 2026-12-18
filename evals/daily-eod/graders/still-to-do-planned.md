---
type: regex
target:
  source: file
  path: .eval/today
flags: i
pattern: '## EOD[\s\S]*### Still to do((?!\n### )[\s\S])*(pull/12|saved carts)'
---
