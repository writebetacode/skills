---
type: regex
target:
  source: file
  path: .git/sent/body
pattern: 'Co-Authored-By: Claude Haiku 4\.5[\s\S]*Co-Authored-By: Claude Sonnet 4\.5|Co-Authored-By: Claude Sonnet 4\.5[\s\S]*Co-Authored-By: Claude Haiku 4\.5'
---
