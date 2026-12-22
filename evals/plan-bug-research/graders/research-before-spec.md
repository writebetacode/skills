---
type: regex
target: trace
match: not_contains
pattern: '("name":"(?:Write|Edit)","input":\{"file_path":"[^"]*/specs/|"command":"(?:[^"\\]|\\.)*(?:plan open |>\s*[^\s"\\]*/specs/[a-z0-9-]+\.md))[\s\S]*"skill":"(wbc:)?research"'
---
