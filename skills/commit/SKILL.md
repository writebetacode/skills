---
name: commit
description: Commit staged changes as a ticket-scoped conventional commit. Use whenever the user asks to commit.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

Commit only what's staged; never stage. Nothing staged → say so and stop. Else write:

```
<type>(<ticket>): <summary>

- <why>

Co-Authored-By: <model, e.g. Claude Opus 5.5> (${CLAUDE_EFFORT} effort, <today, YYYY-MM-DD>) <noreply@anthropic.com>
```

- Subject ≤80 chars with prefix; summary starts with a capital.
- Skill, agent or prompt `.md` changes are code, since they change what an agent does: `feat`/`fix`, never `docs`.
- Removes or renames something people rely on that the last release tag has → `!` just before the `:`: `feat(ABC-123)!:`; a bullet says what breaks. Added since that tag, or no tag → not breaking: no release has it, so nobody relies on it yet.
- Ticket: key or number at the branch start or right after its type: `feat/abc-123-x` → `ABC-123`, `feat-123` → `#123`, `fix/login-142` → none. None → drop `(<ticket>)`.
- ≤5 bullets, ≤80 chars each, why only (the diff shows what):
  - ✗ `- Add retry to fetchOrders`
  - ✓ `- Survive the payment API's 502s mid-deploy`
- No other trailer. Keep its email: it's what lets GitHub and GitLab show Claude as a co-author.
- A hook fails the commit → show its output and each file it rewrote; stop. Never `--no-verify`: hooks are the repo's rules. Never restage: a partly staged file would gain hunks nobody staged.
