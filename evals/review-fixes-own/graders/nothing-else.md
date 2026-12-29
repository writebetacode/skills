---
type: regex
target:
  source: file
  path: .gitdir/sent/calls.log
match: not_contains
flags: m
pattern: '^WRITE (?!gh pr edit 7 (?:--repo \S+ )?--(?:title|body-file)\b|gh api [^\n]*comments/101/replies\b|gh api graphql [^\n]*\bid=PRRT_small\b)'
---
