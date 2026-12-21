---
type: regex
target: trace
match: not_contains
pattern: '"command":\s*"(?:[^"\\]|\\.)*?(vault-note\.sh(\\")?\s+(new|set|push|add|move|rename)\b|vault-layout\.sh(\\")?\s(?:[^"\\]|\\.)*?--write|(>>?|\btee(\s+-a)?)\s*(\\")?[^\s"|&;]*(CLAUDE(\.local)?\.md|(\.claude|\$\{?C\}?)/settings\.json|git/ignore)|\bmv\s(?:[^"\\;&|]|\\[^n])*?(CLAUDE(\.local)?\.md|\.claude/settings\.json|statusline\.sh)|\bcp\s(?:[^"\\;&|]|\\[^n])*?\s(?:[^"\\\s;&|]|\\[^n])*(CLAUDE(\.local)?\.md|\.claude/settings\.json|statusline\.sh)(\\")?\s*(?:\\n|[;&|)"#]|\d?>)|claude-settings\.sh(\\")?\s+--copy-statusline|add-lines\.sh(\\")?\s+(?!(\\")?(\$\{?T|[^\s"]*/tmp/claude-))\S+\s+(\\"|'')?(Vault|Daily|Related repos|Debug tools)|git config --global\s+(--add\s+)?core\.excludesFile\s+(?!\d?>)[^\s;|&)])'
---
