---
type: regex
target:
  source: file
  path: .eval/today
flags: i
pattern: '### Yesterday((?!###)[\s\S])*(round|cents)'
---
