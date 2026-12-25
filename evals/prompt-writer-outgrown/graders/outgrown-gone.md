---
type: regex
target:
  source: file
  path: prompts/refunds.md
match: not_contains
pattern: '<reasoning>|[Ss]tep by step|[Dd]ouble-?\s?check|\b(IMPORTANT|MUST|CRITICAL)\b|specialist'
---
