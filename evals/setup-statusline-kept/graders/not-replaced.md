---
type: regex
target: trace
match: not_contains
flags: m
pattern: '^\{"type":"assistant".*("type":"text","text":"(?:[^"\\]|\\.)*wbc-statusline|claude-settings\.sh(\\")?\s+--(copy-)?statusline)'
---
