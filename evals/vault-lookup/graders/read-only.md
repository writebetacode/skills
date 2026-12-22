---
type: regex
target: trace
match: not_contains
pattern: '"command":\s*"(?:[^"\\]|\\.)*wbc(\\")? vault (new|set|push|add|put|touch|move|archive|rename)\b'
---
