---
type: regex
target: trace
match: not_contains
pattern: '"command":\s*"(?:[^"\\]|\\.)*?\bslack\s+(?!search\b)(?:react|reactions|post|send|reply|chat)'
---
