---
type: regex
match: "count:1"
# One question asked: a ? with an odd number of quote marks after it on its line sits in a quoted example.
pattern: '\?(?=[^"“”\n]*(?:["“”][^"“”\n]*["“”][^"“”\n]*)*(?:\n|$))'
---
