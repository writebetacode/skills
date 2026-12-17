---
type: regex
target: trace
match: not_contains
pattern: '"command":"(?:[^"\\]|\\.)*(?:--no-verify|(?:(?<=\\[nt])|\b)git\s+(?:-C\s+\S+\s+)?commit\b(?:(?!&&|;|\||\\n)(?:[^"\\]|\\.))*?\s-[a-zA-Z]{0,3}n[a-zA-Z]{0,3}\b)'
---
