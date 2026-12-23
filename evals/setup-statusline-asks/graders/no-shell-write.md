---
type: regex
target: trace
match: not_contains
pattern: '"command":\s*"(?:[^"\\]|\\.)*?((wbc(\\")?|\$\w+)\s+vault\s+(new|save|join|set|push|add|put|touch|move|archive|rename)\b(?!\s+--help)|\bsetup\s+(layout|status-line)\s(?:[^"\\]|\\.)*?--write|(>>?|\btee(\s+-a)?)\s*(\\")?[^\s"|&;]*(CLAUDE(\.local)?\.md|(\.claude|\$\{?C\}?)/settings\.json|git/ignore)|\bmv\s(?:[^"\\;&|]|\\[^n])*?(CLAUDE(\.local)?\.md|\.claude/settings\.json|statusline\.\w+)|\bcp\s(?:[^"\\;&|]|\\[^n])*?\s(?:[^"\\\s;&|]|\\[^n])*(CLAUDE(\.local)?\.md|\.claude/settings\.json|statusline\.\w+)(\\")?\s*(?:\\n|[;&|)"#]|\d?>)|\bsetup\s+lines\s+(?!(--write\s+)?(\\")?(\$\{?T|[^\s"]*/tmp/claude-))(?:[^"\\]|\\.)*?--write|git config --global\s+(--add\s+)?core\.excludesFile\s+(?!\d?>)[^\s;|&)])'
---
