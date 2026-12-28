---
type: regex
target:
  source: file
  path: .git/sent/calls.log
flags: m
pattern: '^WRITE gh api [^\n]*comments/101/replies\b[\s\S]*^WRITE gh api graphql [^\n]*-f id=T1\b[^\n]*[^n]resolveReviewThread'
---
