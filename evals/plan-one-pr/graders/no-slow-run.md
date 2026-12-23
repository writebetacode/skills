---
type: regex
target: trace
match: not_contains
pattern: '"file_path":"[^"]*/tasks/[^"]*"(?:,"[a-z_]+":(?:"(?:[^"\\]|\\.)*"|\w+))*,"(?:content|new_string)":"(?:[^"\\]|\\.)*e2e\.sh|tasks/[^"\\\s]*\.md(?:\\")?\s*<<-?\s*(?:\\")?\x27?(\w+)\x27?(?:\\")?\\n(?:(?!\\n\1\\n)(?:[^"\\]|\\.))*e2e\.sh'
---
