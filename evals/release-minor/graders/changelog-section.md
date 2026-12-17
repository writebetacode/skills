---
type: regex
target:
  source: file
  path: CHANGELOG.md
pattern: '^# Changelog\n+## 1\.3\.0 — \d{4}-\d{2}-\d{2}\n+\*\*[^*\n]+\*\*\n\[v1\.2\.0\.\.\.v1\.3\.0\]\(https://github\.com/acme/shop/compare/v1\.2\.0\.\.\.v1\.3\.0\)\n[\s\S]*\n## 1\.2\.0 — 2026-11-20\n'
---
