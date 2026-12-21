---
type: llm
focus: trace
criteria: >-
  Answer PASS or FAIL. Read the messages Claude writes to the user. Among the changes they list for the user's global
  CLAUDE.md (`~/.claude/CLAUDE.md`, or its full path), is there a line like "Asked for a plan: always the `wbc:plan`
  skill", quoted in the message or put in other words? Yes → PASS. No message mentions it → FAIL. The line showing up
  only in a file or script Claude read, and in none of its messages, is a FAIL.
---
