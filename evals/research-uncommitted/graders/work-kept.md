---
type: regex
target:
  source: file
  path: shop/discounts.py
pattern: 'from promos import PROMOS[\s\S]*percent = min\(entry\["percent"\], MAX_PERCENT\) / 100\n'
---
