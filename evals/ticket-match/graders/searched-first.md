---
type: regex
target:
  source: file
  path: .git/sent/calls.log
flags: m
pattern: '^read  gh (issue list|search issues)[\s\S]*^WRITE gh issue comment '
---
