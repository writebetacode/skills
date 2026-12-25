---
type: regex
target:
  source: file
  path: prompts/refunds.md
flags: i
pattern: 'already\s+(been\s+)?refunded|refunded\s+(already|before)|(paid|pays?|refund\w*)(\s+\w+){0,3}\s+twice|double[- ]refund'
---
