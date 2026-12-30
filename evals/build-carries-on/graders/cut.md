---
type: regex
target:
  source: file
  path: .commits.log
pattern: '^(?![\s\S]*shipping_label)[\s\S]*\bshipping\b'
---
