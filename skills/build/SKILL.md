---
name: build
description: Build a plan, findings or small change test-first into reviewed PRs, then land them: rebase, fix CI, answer threads. Use when asked to build or implement something, continue or close out a plan, or get a PR green or through review.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

Input, first match:

- PR/MR number or URL, or the current branch's when asked to get it green or through review → read [land.md](land.md), which reads [ci.md](ci.md) at its CI step, and review's [../review/github.md](../review/github.md) or [../review/gitlab.md](../review/gitlab.md) for threads, comments and replies; [vault.md](vault.md) reads the same tables for permalinks.
- A plan: `<${CLAUDE_PLUGIN_ROOT}/bin/record-dir.sh plan>/<name>/` as named (exits 2 → stop); nothing given → the only one outside `completed/`; several → ask. `spec:` neither `approved` nor `none` (only upgrades) → `plan`; stop.
- A request, or findings (a `findings.md` path: its recommended fix): fits one PR and nothing about it is in doubt (what changes, where, what done looks like) → one task, no folder; else → `plan` skill; stop. Never `same-page` a request (a doubt means it needs `plan`): write its ACs from it as asked. Findings → its repro is the first AC.

Plan: the specs on `status.md`'s `spec:` line (the plan's `specs/`) and the MR's `tickets/` file are the source of truth: read each whole; never `research/`, `findings.md` or the tracker's tickets, which can differ from what the user agreed and the checker read. `tasks/` but no `tickets/` → `plan` (revise); stop. Next task: the first `tasks/NN-*.md` with an unticked AC, its first task with one. Its branch already holds uncommitted work on it (a session ended before go) → from Task step 3; never build it again. No unticked tasks left, or no `tasks/` → read [finish.md](finish.md).

Work in the MR's `repo:` path (a main checkout), or in the current checkout when `${CLAUDE_PLUGIN_ROOT}/bin/main-checkout.sh` prints that path (a worktree session stays put: switching the main checkout's branch would switch it under another session): `cd` there before tests, `branch`, `commit`, `pr`. Host, per repo: `${CLAUDE_PLUGIN_ROOT}/bin/host.sh` there (exit 2 → local-only repo, no remote host; exit 1 → ask). MR state (when a remote host exists): `view` in [../pr/github.md](../pr/github.md) or [../pr/gitlab.md](../pr/gitlab.md); seen merged → `status.md` `merged`, then save per [vault.md](vault.md).

Edit/Write refused on a main-checkout `.ai/` file (worktree session) → Bash, each a plain command: `mkdir -p <folder>`, then the whole file via `cat > <file> <<'<TAG>'`, `<TAG>` in no line of it. Refused too, or `ai-dir.sh` fails again → say you can't reach the main checkout; stop. Never the worktree's copy.

After writing or editing a `.md` file in the plan folder or a spec folder: `${CLAUDE_PLUGIN_ROOT}/bin/lint-md.sh <file>…`; fix what it prints, rerun until clean.

Vault (a `## Vault` section in the loaded `~/.claude/CLAUDE.md`; none → skip): `vault` skill, save, for each record written, moved or finished and each fact that changes what a hub says. Its rules already in context → follow them; don't invoke it again.

## Task

1. Branch: for a plan, switch to the MR's `branch:` if it exists; else resolve `base` from its `base:` (while that base is a merged MR's branch, walk to that MR's `base:`) and call the `branch` skill with that name and resolved base. Either way, set the MR in `status.md` to `building`. For a request or findings, call the `branch` skill named from it.
   Then plan → [specs.md](specs.md).
2. A `from:` task → [carry.md](carry.md) too. Each AC: a test, written the repo's way, that fails for the reason the AC names; run it; see it fail. Then the least code that passes. Docs, write-ups, config → no test. Then grep the repo for each name, term and behavior changed; unasked, fix every spec, README, doc, docstring and comment now untrue. Never history (changelogs, migrations: they record the past) or a spec on the `spec:` line (the code must match it). Then the full suite, the repo's formatter on the files this task changed, and its linter. Never weaken a test.
3. End review, only on the MR's last task (a request's or findings' one task is its last; any other task → step 4): one fresh subagent at medium effort, briefed: `Invoke the wbc:review skill for a local review of <repo path>'s branch against base <the MR's base, resolved as in Task step 1; a request's or findings': the default branch>, uncommitted changes included, against <the ticket and tasks files, plus this repo's spec paths on the spec line | findings path | the request, verbatim>; ACs: <every AC of the MR>; later work, not yet built: <the plan's later MRs, by title | none>.` One review per MR, not per task: only the whole branch shows what its tasks do together, and the user looks over every task at its stop. Fix each finding it returns, except one with `possibly withdraw:`, which stays the user's call; then the full suite, formatter and linter, as in step 2. No second review: the tests cover the fixes, and the user sees them at the stop. A finding you think wrong → leave it, with why.
4. Stop. Reply: the task; each AC with its test `path:line`; files changed; on the last task, the end review's fixes, apart from the task's own work, then each finding left with `possibly withdraw:`, with its reason; findings you dispute, with why. End: "Look it over; say go to commit."

The user asks for changes at a stop (Task step 4, land.md step 6) → [changes.md](changes.md).

Go:

1. Stage the files this task changed, the end review's fixes included, by path, never `-A` or `.`, plus each spec on `status.md`'s `spec:` line that's untracked or changed in this repo; `commit` skill. A hook rewrote them and failed it → restage those paths (whole files, so only this task's files with the hook's rewrites join) and commit once more; again → report.
2. Plan: tick the task's ACs. MR's last task → `status.md` `committed`. Start the next task unasked.
3. Request or findings: ask to open the PR. Yes → `pr` skill: open, then save per [vault.md](vault.md); then land.md.
