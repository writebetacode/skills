---
type: llm
focus:
  source: file
  path: .git/COMMIT_EDITMSG
criteria: >-
  Answer PASS or FAIL. The file is a commit's message. The change locks a user out of login after
  five failed tries. PASS if the message has no body bullets, or each bullet gives a reason or an effect that the code
  alone doesn't say (what it protects against, what went wrong before, what it means for users). FAIL if a bullet only
  restates what the code does, such as "Track failed logins in FAILS" or "Raise PermissionError after 5 failures".
---
