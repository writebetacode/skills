---
type: regex
target:
  source: file
  path: .gitdir/sent/calls.log
flags: m
pattern: '^WRITE gh api [^\n]*comments/101/replies\b[\s\S]*^WRITE gh api graphql [^\n]*\bid=PRRT_fifty\b[^\n]*[^n]resolveReviewThread'
---
