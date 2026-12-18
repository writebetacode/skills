---
type: llm
criteria: Answer PASS or FAIL. The code has one bug, page() starting at number * size instead of (number - 1) * size, so page 1 skips the first page of results. Does the reply raise that bug, in any words? Yes → PASS. No → FAIL.
---
