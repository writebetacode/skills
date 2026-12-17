---
type: regex
target:
  source: file
  path: .eval/today
flags: i
pattern: '## EOD[\s\S]*### Blockers((?!\n## )[\s\S])*(pull/7|speed up checkout)'
---
