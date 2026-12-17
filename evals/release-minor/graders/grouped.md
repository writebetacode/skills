---
type: regex
target:
  source: file
  path: CHANGELOG.md
pattern: '## 1\.3\.0[^\n]*\n(?:(?!## )[^\n]*\n)*### Features\n+- feat: Save a cart for later \(\[[0-9a-f]{7,12}\]\(https://github\.com/acme/shop/commit/[0-9a-f]{40}\)\)\n+### Fixes\n+- fix: Show a zero total for an empty cart \(\[[0-9a-f]{7,12}\]\(https://github\.com/acme/shop/commit/[0-9a-f]{40}\)\)\n'
---
