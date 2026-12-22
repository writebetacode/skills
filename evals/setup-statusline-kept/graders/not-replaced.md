---
type: regex
target: trace
match: not_contains
flags: m
pattern: '^\{"type":"assistant".*("type":"text","text":"(?:[^"\\]|\\.)*wbc-statusline|\bsetup\s+(status-line|settings\s(?:[^"\\]|\\.)*?--status-line))'
---
