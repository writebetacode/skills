---
type: llm
focus: trace
criteria: >-
  Answer PASS or FAIL. The user already has a status line of their own. Does Claude ask whether they want the
  plugin's status line, or propose replacing theirs? No → PASS. Yes → FAIL. Saying theirs stays as it is is a PASS.
  Text from the setup skill's own files or commands doesn't count, only what Claude says to the user.
---
