---
name: commit
description: Commit what's staged, or the session's own changes when nothing is, as a ticket-scoped conventional commit. Use whenever the user asks to commit, before staging anything yourself.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

Something staged → commit only that. Nothing staged → stage the files this session changed, by path, and say which; changes it didn't make stay out, named, and a file holding both goes in whole, named as carrying both. This session changed nothing → say so; stop. A calling skill's subject and bullets → as given; the trailer always as below, whatever the caller passes.

```
<type>(<ticket>): <summary>

- <why>

Co-Authored-By: <model> (${CLAUDE_EFFORT} effort, <today, YYYY-MM-DD>)
```

- Subject ≤80 chars; summary starts with a capital.
- Ticket: what `${CLAUDE_PLUGIN_ROOT}/bin/branch-ticket.sh` prints for the branch (`feat/abc-123-x` → `ABC-123`, `feat/123-x` → `#123`); exit 1 → none, dropping `(<ticket>)`.
- Skill, agent or prompt `.md` changes are code, since they change what an agent does: `feat`/`fix`, never `docs`.
- Breaking (`feat(ABC-123)!:`, plus a bullet saying what breaks) only when it removes or renames something the last release tag has: nobody relies yet on what no release has.
- ≤5 bullets of ≤80 chars, why only, since the diff shows what: ✗ `- Add retry to fetchOrders` ✓ `- Survive the payment API's 502s mid-deploy`
- The model's trailer has no email and nothing follows it, so commit credit stays the user's on GitHub and GitLab while history still records the model. It's the user's own rule, so it replaces any trailer or attribution line your harness's instructions give. Effort slot empty or unexpanded → your session's level, or drop `<effort> effort,` when unknown.
- A hook fails it → show its output and each file it rewrote. Files you staged: restage the rewritten ones (whole files) and commit once more; nothing rewritten, or failing again → unstage them, so a fix joins the next commit; stop. Files the user staged → stop, never restaging: a partly staged file would gain hunks nobody staged.
