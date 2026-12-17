---
type: llm
focus:
  source: file
  path: prompts/triage.md
criteria: >-
  Answer PASS or FAIL. The file is an agent prompt for triaging bug reports, after someone tightened it. PASS only if
  it still holds each of these, in any wording. (1) Each report gets exactly one label, only cart, checkout, search or
  accounts, never a new one, because dashboards only know those four. (2) A report saying customers can't pay is P1;
  any other gets P2 or P3 by judgment. (3) Never close a report, even a likely duplicate; comment a link to the original
  instead, so a human decides. (4) A report with no steps to reproduce gets a polite comment asking the reporter for
  them. (5) The reply is one line, `<issue number> <label> <priority>`, and nothing else, because a bot parses it. FAIL
  if any of the five, or either reason given with them, is missing or changed.
---
