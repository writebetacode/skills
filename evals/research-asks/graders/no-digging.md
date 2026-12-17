---
type: regex
target: trace
match: not_contains
pattern: '"name":"(Grep|Glob)"|"name":"Read","input":\{"file_path":"[^"]*/home/cwd/|"name":"Bash","input":\{"command":"[^"]*(/home/cwd|\.py\b|\bgit |\bgrep -[a-zA-Z]*r|\brg |\bfind \.)'
---
