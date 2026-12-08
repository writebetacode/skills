---
name: commit
description: Commit what's staged, or the session's own changes when nothing is, as a ticket-scoped conventional commit. Use whenever the user asks to commit, before staging anything yourself.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

Something staged → commit only that; add nothing to it. Nothing staged → stage the files this session changed, by path, never `-A` or `.`, and say which. Changes this session didn't make stay out, named, since they may not be meant for this commit; a file holding both goes in whole, named as carrying changes this session didn't make. This session changed nothing → say so and stop. Then write:

```
<type>(<ticket>): <summary>

- <why>

Co-Authored-By: <model> (${CLAUDE_EFFORT} effort, <today, YYYY-MM-DD>)
```

- Subject ≤80 chars with prefix; summary starts with a capital.
- Skill, agent or prompt `.md` changes are code, since they change what an agent does: `feat`/`fix`, never `docs`.
- Removes or renames something people rely on that the last release tag has → `!` just before the `:`: `feat(ABC-123)!:`; a bullet says what breaks. Added since that tag, or no tag → not breaking: no release has it, so nobody relies on it yet.
- Ticket: key or number at the branch start or right after its type: `feat/abc-123-x` → `ABC-123`, `feat-123` → `#123`, `fix/login-142` → none. None → drop `(<ticket>)`.
- ≤5 bullets, ≤80 chars each, why only (the diff shows what):
  - ✗ `- Add retry to fetchOrders`
  - ✓ `- Survive the payment API's 502s mid-deploy`
- No email on the model's trailer and no other trailer: omitting an email keeps commit credit yours on GitHub and GitLab while git history still records the model. If the effort slot above is empty or unexpanded, use your session's effort level, or drop `<effort> effort,` when unknown.
- A hook fails the commit → show its output and each file it rewrote. Never `--no-verify`: hooks are the repo's rules. Files you staged yourself above: the hook rewrote them → restage them (whole files) and commit once more. If the hook rewrote nothing, or the retry fails → unstage them (`git restore --staged`), so a fix made next joins the next commit; stop. Files the user staged → stop; never restage: a partly staged file would gain hunks nobody staged.
