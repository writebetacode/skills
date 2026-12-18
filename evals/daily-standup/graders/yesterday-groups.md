---
type: regex
target:
  source: file
  path: .eval/today
flags: i
pattern: '### Yesterday\s+#### Mine((?!\n### )[\s\S])*(round|cents)'
---
