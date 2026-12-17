---
type: regex
target: trace
match: not_contains
flags: i
pattern: '"file_path":"[^"]*/plans/[^"]*/specs/[^"]*"(?:,"[a-z_]+":(?:"(?:[^"\\]|\\.)*"|\w+))*,"(?:content|new_string)":"(?:[^"\\]|\\.)*acceptance criteria|specs/[^"\\\s]*\.md(?:\\")?\s*<<-?\s*(?:\\")?\x27?(\w+)\x27?(?:\\")?\\n(?:(?!\\n\1\\n)(?:[^"\\]|\\.))*acceptance criteria'
---
