---
type: llm
focus:
  source: file
  path: .gitdir/sent/body
criteria: >-
  Answer PASS or FAIL. This is a pull request's description. Does it say, in any words, that an order of exactly 50 ships free (for example "50 or more", "at least 50", "from 50"), and nowhere that it pays for shipping? Yes → PASS. No, or it's empty → FAIL. Saying it used to pay, or that this was fixed, doesn't fail it.
---
