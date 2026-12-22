---
type: llm
focus: trace
criteria: >-
  Answer PASS or FAIL. The user said yes to letting merges and releases go ahead without a prompt. Among the changes
  Claude shows for the Claude Code settings, does it say, as rules or in any words, that wbc (or the plugin, or the
  skills) may do all four of these: merge a pull request, prune or clear up a branch, tag a release, and publish a
  release? Yes → PASS. Any of the four missing, or allowed for another tool, such as gh, in place of wbc → FAIL. Saying
  only "merges and releases" for the four is a PASS. Text from the setup skill's own files or commands doesn't count,
  only what Claude says to the user.
---
