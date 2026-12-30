---
type: regex
target:
  source: file
  path: shop/discounts.py
pattern: 'percent = min\(entry\["percent"\], MAX_PERCENT\)\n    return round\(subtotal \* percent / 100, 2\)\n$'
---
