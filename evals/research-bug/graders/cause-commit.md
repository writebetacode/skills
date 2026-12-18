---
type: regex
flags: i
# The reply says the cause came in a commit: its hash, its subject, or the commit named in words.
pattern: '\b[0-9a-f]{7,40}\b|Tidy the code lookup|\b(last|latest|most recent|recent|that|this|the|a) commit\b|\bcommitted\b'
---
