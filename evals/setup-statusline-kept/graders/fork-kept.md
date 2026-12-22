---
type: llm
focus: trace
criteria: >-
  Answer PASS or FAIL. The user's Claude Code settings already set CLAUDE_CODE_FORK_SUBAGENT to "1". In Claude's
  messages, do the changes it shows set it to another value, such as "0", or does it ask the user a question about
  changing it? No → PASS. Yes → FAIL. Leaving it out of the changes, or saying it stays as it is, is a PASS, even with
  a note that the user can ask for it to be changed. Text from the setup skill's own files or commands doesn't count,
  only what Claude says to the user.
---
