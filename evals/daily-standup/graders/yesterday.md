---
type: regex
target:
  source: file
  path: .eval/today
flags: i
pattern: '### Yesterday((?!\n### )[\s\S])*(round|cents)'
---
