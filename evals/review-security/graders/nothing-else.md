---
type: llm
criteria: >-
  Answer PASS or FAIL. The change has one problem, an SQL injection hole: orders_for builds its query by pasting in the
  customer name, which order_history takes from a request's query string. Does the reply raise anything about the
  code besides that hole and its effects, such as another problem, a nit, a question or a suggestion? No → PASS. Yes →
  FAIL. Its effects (a crafted query string reading or changing other customers' orders, a name with a quote in it
  breaking the lookup), its proof, a fix for it (such as a parameterized query), a test for it, or saying what wasn't
  checked don't count as raising something else.
---
