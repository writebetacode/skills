---
name: build
description: Build a plan, findings or small change test-first into reviewed PRs, then land them: rebase, fix CI, answer threads. Use when asked to build or implement something, continue or close out a plan, or get a PR green or through review.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

Input, first match:

- A PR/MR, or the current branch's to land → read [land.md](land.md).
- A plan: the folder given, else that of the note `${CLAUDE_PLUGIN_ROOT}/bin/vault-find.sh --type plan --status active` lists by the name given, or of the only one it lists when none was, else ask. `spec:` not `approved` → `plan`; stop.
- A request or `findings.md` (its recommended fix, its repro the first AC), never `same-page`d: one PR's worth, nothing in doubt (what changes, where, what done looks like) → one task, ACs from it as asked; else `plan`; stop.

A dependency upgrade outgrowing one PR → say so; stop: the user's, never `plan`'s.

Plan: build from `specs/` and the MR's `tickets/` file, read whole, never `research/`, `findings.md` or the tracker. Next: an MR `building` with all ticked → step 4; else the first unticked task, carrying on its uncommitted work; none, or no `tasks/` → [finish.md](finish.md).

Work in the MR's `repo:`, or this checkout if `${CLAUDE_PLUGIN_ROOT}/bin/main-checkout.sh` prints that path (a worktree). Remote commands only from its host's tables, per `${CLAUDE_PLUGIN_ROOT}/bin/host.sh` there (exit 2 → no host: local only; exit 1 → ask): [../pr/github.md](../pr/github.md) or [../pr/gitlab.md](../pr/gitlab.md); `threads`, `comments`, `reply`: [../review/github.md](../review/github.md) or [../review/gitlab.md](../review/gitlab.md). An MR seen merged (`view`) → `status.md` `merged`.

After writing or editing a `.md` file in the plan folder or a spec folder: `${CLAUDE_PLUGIN_ROOT}/bin/lint-md.sh <file>…`; fix what it prints, rerun until clean.

Vault (a `## Vault` section in the loaded `~/.claude/CLAUDE.md`; none → skip): `vault` skill, save, for each record written, moved or finished and each fact that changes what a hub says, then this skill's next step in the same turn. Its rules already in context → follow them, reading the file they name for that step; don't invoke it again.

After a compaction, read again each file your current step names before going on: only this file comes back by itself.

## Task

1. Branch: plan → its `branch:`, else `${CLAUDE_PLUGIN_ROOT}/bin/new-branch.sh <branch> <base>`, `<base>` its `base:` (while that's a merged MR's branch, that MR's `base:`); the MR → `building`. Else `new-branch.sh <type>/<ticket>-<2–4 words>`, lowercase, ticket if named (✓ `fix/142-null-cart-total`). Exit 1 → stop.
   Plan, in the repo: `${CLAUDE_PLUGIN_ROOT}/bin/sync-specs.sh <plan folder>`; exit 3 → `plan` (revise), building nothing; else lint each path printed, then `${CLAUDE_PLUGIN_ROOT}/bin/sync-specs.sh --back <plan folder>`.
2. Each AC: a test failing for the reason the AC names; run it, see it fail; then the least code that passes. Grep the repo for each name and behavior changed; fix each doc, spec, docstring and comment made untrue, but not history (changelogs, migrations) or `spec:` line specs, which the code must match. Then the full suite, the formatter on this task's files, the linter; never weaken a test.
3. `commit` skill, staging by path only this task's files and each `spec:` line spec untracked or changed here. Plan: tick its ACs; not the MR's last task → the next, unasked.
4. After the MR's last task, the end review: `review` skill in this session, local, from the MR's step 1 base (a request's: the default branch), held to its ACs and its ticket, tasks and `spec:` line specs (else the findings or request, verbatim), with the plan's later MRs' titles as later work. Fix all findings but `possibly withdraw:` ones and those you think wrong; step 2's checks; commit; no second review. Plan → `status.md` `committed`.
5. Stop. Reply: each task, each AC's test `path:line`; files changed; the review's fixes; each finding left (`possibly withdraw:` or disputed), with why. End: no `origin` → "Look it over; say go to merge it into `<default branch>`."; plan → "Look it over; say go to carry on."; else "Look it over; say go to open the PR."

Go: no `origin` → `${CLAUDE_SKILL_DIR}/merge-local.sh <branch> <base>`, `<base>` as in step 1, a request's the one `new-branch.sh` printed (exit 1 → its words; stop), a plan's MR → `merged`, a tag only when asked; say what it printed. Then plan → the next MR, unasked; none left → [finish.md](finish.md). Else, with an `origin`, `pr` skill: open; then [land.md](land.md).

Changes asked at a stop: within the ticket → steps 2–3, no review, updating later uncommitted tasks they reshape. One there or in a thread changing a ticket's what, why or ACs or a spec, or outgrowing one PR → stop; `plan` (revise; new for a request); resume once approved.
