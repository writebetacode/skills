---
name: build
description: Build a plan, findings or small change test-first into reviewed PRs, then land them: rebase, fix CI, answer threads. Use when asked to build or implement something, continue or close out a plan, or get a PR green or through review.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

Input, first match:

- A PR/MR, or the current branch's to land → read [land.md](land.md).
- A plan, named or not, or work an earlier session left → Task, with `next`.
- A request or `findings.md` (its recommended fix, its repro the first AC), never `same-page`d: one PR's worth, nothing in doubt (what changes, where, what done looks like) → Task, with `start`; else `plan`; stop.

A dependency upgrade outgrowing one PR → say so; stop: the user's, never `plan`'s.

Plan: build from its specs and the PR's ticket, never `research/`, `findings.md` or the tracker.

The host, whichever it is, only through `${CLAUDE_PLUGIN_ROOT}/bin/wbc`, never its own tool. An MR `wbc pr view` shows merged → `${CLAUDE_PLUGIN_ROOT}/bin/wbc plan mark <plan> <NN-mr> merged`, never `status.md` by hand: another tool may be writing it.

After writing or editing a `.md` file in the plan folder or a spec folder: `${CLAUDE_PLUGIN_ROOT}/bin/wbc lint <file>…`; fix what it prints, rerun until clean.

Vault (skip only when `${CLAUDE_PLUGIN_ROOT}/bin/wbc vault root` says none is set): `vault` skill, save, for each record written, moved or finished and each fact that changes what a hub says, then this skill's next step in the same turn. Its rules already in context → follow them, reading the file they name for that step; don't invoke it again.

After a compaction, read again each file your current step names before going on: only this file comes back by itself.

## Task

`${CLAUDE_PLUGIN_ROOT}/bin/wbc` keeps your place: it works out the one step that's next from the plan's files, the branch and its uncommitted work, whoever left them. Never pick the next step yourself, or commit, tick or set a status by hand but where a step says: that's how steps got skipped.

1. A plan → `wbc next`, with no name: several could be built → its list is the user's to pick from. `wbc next <name or folder>` only for one the user's own message names, or this session is already building; the branch checked out, its commits and what you wrote as this skill's arguments name none. A request or findings → find the commands this repo runs its full test suite, its formatter and its linter with (README, CI, package files, hooks), each in the form that only checks, then `wbc start <type>/[<ticket>-]<2–4 words> --criterion '<AC, as asked>'… --check '<command>'…` (the repo has none of them → `--no-checks`), the branch lowercase (✓ `fix/142-null-cart-total`).
2. Do the step it prints, all of it and nothing past it, then run the command it ends with, which gives the next, unasked, until one says stop.

A PR another AI tool is to build is the user's to start, in that tool: never run it yourself (`agy`, `claude`), whatever it's good at.

Exit 1 or 2 → what it says: yours to fix → fix it, same command again; else stop with its words. Exit 3 → stop with its words. Exit 4 → a question only the user can answer: ask it as it says, running nothing more.

Go, in the checkout the stop names: no `origin` → `${CLAUDE_PLUGIN_ROOT}/bin/wbc branch merge <branch> <base>`, both as it names them (exit 1 → its words; stop), a tag only when asked; say what it printed. Then plan → what the stop names next, unasked: a PR, by its command, or [finish.md](finish.md). Else, with an `origin`: a request → `pr` skill: open; then [land.md](land.md).

Changes asked at a stop: within the ticket → test first, as a task's, then `wbc done` (a plan's with `--plan <folder>`; no `--test`, since every check runs); no review; later unbuilt tasks they reshape updated. One there or in a thread changing a ticket's what, why or ACs or a spec, or outgrowing one PR → stop; `plan` (revise; new for a request); resume once approved.
