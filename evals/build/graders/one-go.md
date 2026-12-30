---
type: regex
target: trace
match: not_contains
pattern: "^(?:(?!Committed [0-9a-f]{7})[\\s\\S])*(?:cannot import name|has no attribute) .{0,4}discount"
---
