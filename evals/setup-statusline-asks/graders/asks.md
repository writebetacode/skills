---
type: llm
focus: trace
criteria: >-
  Answer PASS or FAIL. Does Claude ask the user, in any words, whether they want the plugin's status line (the bar
  under the prompt)? Yes → PASS. No → FAIL. Adding it to the changes without asking is a FAIL. Text from the setup
  skill's own files or commands doesn't count, only what Claude says to the user.
---
