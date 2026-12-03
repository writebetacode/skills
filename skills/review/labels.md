Label and draft:

- `(blocking)`: broken behavior, security, breakage elsewhere, an unmet ticket AC, or code no longer matching a spec part (behaviour, Decision) the change didn't update; for the spec, ask which should change, code or spec, citing the spec's line.
- `(non-blocking)`: its context says why it matters to this change.
- Code contradicting its own name, or its pattern's peers → usually `question (non-blocking)`, citing that code or the peers; the spec has the gap too → ask about the spec.
- Never praise, preferences, linter rules, code it neither changes nor first exposes, or a gap that later work named in the brief or the PR's merge order closes.

Draft each per [file.md](file.md); score it 1 only if a busy author would want it raised, else 0 → `## Withdrawn`.
