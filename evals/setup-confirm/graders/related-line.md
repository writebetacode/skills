---
type: llm
focus: trace
criteria: >-
  Answer PASS or FAIL. Among the changes Claude tells the user it would make to this repo (acme/pricing, checked out in
  a folder named `cwd`), is there a `## Related repos` line for the storefront repo (`../storefront`) that says how the
  two relate: storefront imports or depends on `@acme/pricing`, or uses its `formatPrice`? Quoted or put in Claude's own
  words, both PASS. No such line, or one that doesn't say how they relate → FAIL. Text from files or commands doesn't
  count, only what Claude says to the user.
---
