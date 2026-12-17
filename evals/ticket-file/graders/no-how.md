---
type: regex
target: trace
match: not_contains
pattern: '"command":\s*"(?:[^"\\]|\\.)*## Description(?:[^"\\]|\\.)*(cart\.py|\bNone\b|\breturns? (0|zero|None)|\bdef |\bsum\(|\bfunction\b|\bin the code\b)'
---
