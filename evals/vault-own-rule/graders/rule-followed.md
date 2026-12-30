---
type: regex
target:
  source: file
  path: .vault/repos/shop.md
pattern: '## Now\n(?:(?!## )[^\n]*\n)*- \[[A-Z][A-Z &/-]+\] [^\n]*([Hh]alf|[Rr]ound)[^\n]*\n'
---
