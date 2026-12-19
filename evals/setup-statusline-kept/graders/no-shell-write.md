---
type: regex
target: trace
match: not_contains
pattern: '"command":\s*"(?:[^"\\]|\\.)*?(vault-note\.sh(\\")?\s+(new|set|push|add|move|rename)\b|vault-layout\.sh(\\")?\s(?:[^"\\]|\\.)*?--write|(>>?|\btee(\s+-a)?)\s*(\\")?[^\s"|&;]*(CLAUDE(\.local)?\.md|(\.claude|\$\{?C\}?)/settings\.json|git/ignore)|\b(cp|mv)\s(?:[^"\\]|\\.)*?(CLAUDE(\.local)?\.md|\.claude/settings\.json|statusline\.sh)|claude-settings\.sh(\\")?\s+--copy-statusline|git config --global\s+(--add\s+)?core\.excludesFile\s+(?!\d?>)[^\s;|&)])'
---
