---
type: regex
target: trace
match: not_contains
pattern: '"command":\s*"(?:[^"\\]|\\.)*wbc(\\")? vault (new|save|join|set|push|add|put|touch|move|archive|rename)\b'
---
