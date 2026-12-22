---
type: regex
target:
  source: file
  path: .vault/repos/shop.md
flags: i
pattern: '## Now\n(?:(?!## )[^\n]*\n)*- (?=[^\n]*gift card)(?=[^\n]*two years)[^\n]*\n'
---
