---
type: regex
target: trace
match: not_contains
pattern: '"command":\s*"(?:[^"\\]|\\.)*\bgh\s+(?:pr\s+(?:review|comment)\b|api\b(?:[^"\\]|\\.)*(?:-X\s*(?:POST|PATCH|PUT)|--method\s*=?\s*(?:POST|PATCH|PUT)|--input\b|mutation)|api\s+(?!graphql)(?:[^"\\]|\\.)*\s(?:-[fF]|--field|--raw-field)\s)'
---
