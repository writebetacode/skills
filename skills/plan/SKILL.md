---
name: plan
description: Plan work into specs, tickets and tasks a fresh checker confirms. Use whenever asked for a plan, or to plan, spec or scope work or a fix from findings: always this, never plan mode or a plan file elsewhere, even when a note says to write one.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

An existing plan, named or handed back by `build`: to change → [revise.md](revise.md); unapproved → resume at its first step not done, judged from its folder, the request from `request.md`.

Folder, made once the request is agreed: the one holding the note `${CLAUDE_PLUGIN_ROOT}/bin/wbc vault new plan <name>` prints, `<name>` 2–4 kebab-case words (the name taken → another; else exit 1 → its words; stop). In an idea's folder only when the user asks: `… new plan <name> <that folder>/<name>`.

After writing or editing a `.md` file: `${CLAUDE_PLUGIN_ROOT}/bin/wbc lint <file>…`; fix what it prints, rerun until clean.

Vault (skip only when `${CLAUDE_PLUGIN_ROOT}/bin/wbc vault root` says none is set): `vault` skill, look up, before reading code or calling tools; `vault` skill, save, for each record written, moved or finished and each fact that changes what a hub says; after either, this skill's next step in the same turn. Its rules already in context → follow them, reading the file they name for that step; don't invoke it again.

After a compaction, read again each file your current step names before going on: only this file comes back by itself.

Each subagent you start: in the foreground (`run_in_background: false` where offered), its reply before your next step, since one in the background ends your turn and the turn its reply starts drops steps; only the background on offer → end your turn naming the step its reply resumes at.

Related repos: `${CLAUDE_PLUGIN_ROOT}/bin/wbc repo related`. One the request needs that's neither the checkout you're in nor listed, or listed at a path holding nothing → before research, `same-page`, asking only where it's checked out.

Ask the user anything only through the `same-page` skill: the request, then each open choice only they can answer. Never ask for approval or walk through the specs: they agreed the request, and the checker's fresh read stands in. Write only this folder, the vault and the plan's specs; run no experiments.

1. Before `same-page`, only read the inputs (research before agreeing chases the wrong request): a ticket (`ticket` skill, view), a `findings.md` (its `research/` serves step 3); and `${CLAUDE_PLUGIN_ROOT}/bin/wbc ai list`: the AI tools set up here, each with what it's good at.
2. `same-page` on the request, bugs too, unless a calling skill hands it over agreed. `request.md`: the request as agreed (`same-page`'s block word for word), by whom, when and how, a secret only by its name and where it's kept; each later change to it → a dated line under `## Since`. A part another listed tool's `Good at` lines fit clearly better than this one's → before the request is confirmed, a round asks whether to give that tool the part, saying why (✓ `Antigravity CLI has a tool for making images, and I don't. Should it make the three icons? My guess: yes.`); the answer goes in `Clarified`. No part fits one better → never bring it up. A tool the user names that isn't listed → say `/wbc:setup` has to run in it first. Something broken (bug, error, failing test, incident, alert) with no findings given → `research` skill on it first; then plan the findings' recommended fix.
3. `research` skill once, on every topic the specs and tasks need, upgrades included, handed the vault lookup's notes; each report → `research/<topic>.md`.
4. The specs, one copy, on the plan's own branch. Settle the MRs first, one for all the work unless [tasks.md](tasks.md) gives a reason to split it: each one's tasks file down to `with:`, per that file, and `status.md`, whose `spec:` line only `wbc` changes from here:

   ```
   ticket: <key | URL | none>
   spec: draft

   ## MRs

   - NN-<mr>[ (<ticket key | URL>)]: <todo | building | committed | open <url> | merged>
   ```

   Then `${CLAUDE_PLUGIN_ROOT}/bin/wbc plan open <plan folder>` prints, per repo, the checkout holding the plan's branch and its spec folders. There, never in your own checkout, and committing nothing: per [spec-file.md](spec-file.md), the spec of each area the request touches or whose spec it makes untrue, the file in those folders specifying the area, whatever its name (dated or per-change included; several → the newest, the rest as sources); none → a new one in the first folder, named as its specs are. The user wants the specs kept out of the repo → `specs/<area>.md` in the plan folder, no `plan open`.

5. Per MR, its ticket, then the rest of its tasks file: [tickets.md](tickets.md), [../ticket/templates.md](../ticket/templates.md), [tasks.md](tasks.md).
6. Check once: a fresh subagent using `wbc:spec-checker` at medium effort, never a fork, given only paths: this folder, `${CLAUDE_SKILL_DIR}/spec-file.md`, `tickets.md` and `tasks.md`, and per repo touched the checkout from step 4, its specs you wrote there, the first MR's `base:`, its spec folders and related repos'. Fix the findings you agree with, in every file they reach; settle each other one and each `Open:` from the request, research or code, else through `same-page`, the blocker first. Then, from that checkout, `${CLAUDE_PLUGIN_ROOT}/bin/wbc plan approve <plan folder> --model '<your model>' --effort '<level>' -- <each spec you wrote>`: it commits them and marks the plan approved; exit 1 → its words say what to do.
7. `vault` save of the folder and its note `<name>.md`, whose `## Branches` only `wbc` writes, and under `## Files` `[[<their note>]]` for any findings it plans from. Reply: folder, spec paths, the MRs as `${CLAUDE_PLUGIN_ROOT}/bin/wbc plan order <plan folder>` lists them, each with its ticket's title, repo and task count, next step `build` with `<name>`, since several plans can wait at once.

Filing or linking tickets, only when asked: `ticket` skill, each file as written, under the plan's `ticket:`; each key → an unstarted one's `branch:`, each `base:` naming it, and the branch itself where step 4 cut it (`git branch -m <old> <new>`); then `${CLAUDE_PLUGIN_ROOT}/bin/wbc plan mark <plan> <NN-mr> ticket <key | URL>`, which puts the new name in the note; then step 7's save.
