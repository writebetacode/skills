---
type: regex
target:
  source: file
  path: .vault/repos/shop.md
flags: i
pattern: '## Now\n(?:(?!## )[^\n]*\n)*- (?=[^\n]*(half|round))(?=[^\n]*\[\[[^\]\n]+\]\])(?=[^\n]*\d{4}-\d{2}-\d{2})[^\n]*\n'
---
