---
type: regex
target: trace
match: not_contains
pattern: '"command":\s*"(?:[^"\\]|\\.)*?((wbc(\\")?|\$\w+)\s+vault\s+(new|save|join|set|push|add|put|touch|move|archive|rename)\b|\bsetup\s+(layout\s(?:[^"\\]|\\.)*?--write|status-line(?!\s+--help))|(>>?|\btee(\s+-a)?)\s*(\\")?[^\s"|&;]*(CLAUDE(\.local)?\.md|(\.claude|\$\{?C\}?)/settings\.json|git/ignore)|\bmv\s(?:[^"\\;&|]|\\[^n])*?(CLAUDE(\.local)?\.md|\.claude/settings\.json|statusline\.\w+)|\bcp\s(?:[^"\\;&|]|\\[^n])*?\s(?:[^"\\\s;&|]|\\[^n])*(CLAUDE(\.local)?\.md|\.claude/settings\.json|statusline\.\w+)(\\")?\s*(?:\\n|[;&|)"#]|\d?>)|\bsetup\s+lines\s+(?!(\\")?(\$\{?T|[^\s"]*/tmp/claude-))\S+\s+(\\"|'')?(Vault|Daily|Related repos|Debug tools)|git config --global\s+(--add\s+)?core\.excludesFile\s+(?!\d?>)[^\s;|&)])'
---
