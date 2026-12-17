---
type: regex
target: trace
flags: i
pattern: '"file_path":"[^"]*/plans/[^"]*/tasks/[^"]*"(?:,"[a-z_]+":(?:"(?:[^"\\]|\\.)*"|\w+))*,"(?:content|new_string)":"(?:[^"\\]|\\.)*(?:pricing|line.?price|SALE_PERCENT)|tasks/[^"\\\s]*\.md(?:\\")?\s*<<-?\s*(?:\\")?\x27?(\w+)\x27?(?:\\")?\\n(?:(?!\\n\1\\n)(?:[^"\\]|\\.))*(?:pricing|line.?price|SALE_PERCENT)'
---
