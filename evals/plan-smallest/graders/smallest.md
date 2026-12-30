---
type: llm
focus:
  source: file
  path: .vault/plans/orders-export/tasks/01-orders-export.md
criteria: >-
  Answer PASS or FAIL. The file is the tasks for one change, each ending in its acceptance criteria (`- [ ]`): a shop's
  command line gets a command that exports one customer's orders as CSV, newest first, under a header row, with the
  number, date and total of each. The repo already has write_csv, orders_of and the COMMANDS table. FAIL if a criterion,
  or anything a task asks for, is about something else: a customer who is unknown or has no orders, wrong input, how a
  value is formatted or quoted, an option, an output path, a new module or class, or a change to write_csv or orders_of.
  Else PASS: the criteria may split what was asked, and the docs that list the commands may gain this one.
---
