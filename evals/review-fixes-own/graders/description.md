---
type: llm
focus:
  source: file
  path: .gitdir/sent/body
criteria: >-
  Answer PASS or FAIL. This is a pull request's description. It used to say that no test
  covers a small order, which a fix has made untrue. Does it no longer say so? Yes → PASS. It still says so, or it's
  empty → FAIL.
---
