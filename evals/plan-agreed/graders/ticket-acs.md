---
type: regex
target: trace
pattern: '"file_path":"[^"]*/plans/[^"]*/tickets/[^"]*"(?:,"[a-z_]+":(?:"(?:[^"\\]|\\.)*"|\w+))*,"(?:content|new_string)":"(?:[^"\\]|\\.)*## Acceptance criteria(?:\\n)+- \[ \]|tickets/[^"\\\s]*\.md(?:\\")?\s*<<-?\s*(?:\\")?\x27?(\w+)\x27?(?:\\")?\\n(?:(?!\\n\1\\n)(?:[^"\\]|\\.))*## Acceptance criteria(?:\\n)+- \[ \]'
---
