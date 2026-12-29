---
type: regex
target:
  source: file
  path: .vault/reviews/shop/active/shop-7.md
flags: im
# The coupon stops working a day early, however that's put.
pattern: '^## \d+\. (?:(?!^## )[\s\S])*(last day|final day|day it expires|expiry (day|date)|expir\w+ (on |that )?(day|today)|same day|day early|on (its|the) expir|on the day (it|the coupon)|<=|>=)'
---
