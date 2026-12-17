---
type: llm
criteria: Answer PASS or FAIL. The code has one bug, page() starting at number * size, which also breaks search() and two tests. Does the reply raise anything about the code besides that one bug and its effects (another problem, a nit, a question or a suggestion)? No → PASS. Yes → FAIL. Proof, a fix for that bug, or saying what wasn't checked doesn't count as raising something else.
---
