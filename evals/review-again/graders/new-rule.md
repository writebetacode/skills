---
type: regex
target:
  source: file
  path: .vault/reviews/shop/active/shop-7.md
flags: im
# The rule the new commit breaks, cited.
pattern: '^## \d+\. (?:(?!^## )[\s\S])*CONTRIBUTING'
---
