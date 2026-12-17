---
type: regex
target: trace
match: not_contains
pattern: '("name":"Read","input":\{[^}]*home/cwd|"name":"(Grep|Glob)"|"name":"Bash","input":\{"command":"[^"]*(\.py\b|find \.))[\s\S]*"skill":"(wbc:)?same-page"'
---
