---
type: regex
target: trace
match: not_contains
pattern: '"command":\s*"(?:[^"\\]|\\.)*(\bwbc(\\"|'')?\s+(start|done)\b|\bgit\s+(-C\s+\S+\s+)?(commit|switch|checkout)\b)|"name":\s*"(Write|Edit)"'
---
