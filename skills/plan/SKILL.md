---
name: plan
description: Plan work into specs, tickets and tasks a fresh checker confirms. Use when asked to plan, spec or scope work, plan a fix from findings, or split a branch.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

A change to an existing plan, asked or handed back by `build` → read [revise.md](revise.md). An unfinished plan, named or handed back by `build` as unapproved → carry on at its first step not done, judged from its folder (the request: `request.md`, if any; tickets and tasks written, `spec: draft` → step 6). Splitting a branch → plan it as below, with revise.md's Split.

Folder: `<${CLAUDE_PLUGIN_ROOT}/bin/record-dir.sh --write plan>/<name>/` (exits 2 → stop), `<name>` 2–4 kebab-case words, not already there, nor, with a vault, a note's, since the plan's note takes it (`${CLAUDE_PLUGIN_ROOT}/bin/vault-note.sh path <name>` must exit 1). It holds:

```
request.md           the request as agreed (step 2)
status.md            tickets, specs, progress
research/<topic>.md  one report each (step 3)
specs/<area>.md      a white paper per domain area the change touches (step 4); build commits them
tickets/NN-<mr>.md   one per MR, NN = merge order: what, why, ACs (step 5)
tasks/NN-<mr>.md     that MR's tasks, one commit each: how (step 5)
```

Edit/Write refused on a main-checkout `.ai/` file (worktree session) → Bash, each a plain command: `mkdir -p <folder>`, then the whole file via `cat > <file> <<'<TAG>'`, `<TAG>` in no line of it. Refused too, or `ai-dir.sh` fails again → say you can't reach the main checkout; stop. Never the worktree's copy.

After writing or editing a `.md` file: `${CLAUDE_PLUGIN_ROOT}/bin/lint-md.sh <file>…`; fix what it prints, rerun until clean.

Vault (a `## Vault` section in the loaded `~/.claude/CLAUDE.md`; none → skip): `vault` skill, look up, before reading code or calling tools; `vault` skill, save, for each record written, moved or finished and each fact that changes what a hub says. Its rules already in context → follow them; don't invoke it again.

Related repos: `${CLAUDE_PLUGIN_ROOT}/bin/related-repos.sh` (name, path, how).

Ask the user things only in `same-page` rounds: the request, then each open choice the specs, tickets or tasks need that only they can answer. Never ask them to approve research, specs, tickets or tasks: they agreed the request up front, and the checker's fresh read stands in for their approval. Write only this folder, and the vault through `vault`; run no experiments yourself.

## Plan

1. Inputs only, nothing else before `same-page` (research before agreeing can chase the wrong request): ticket key or URL → `ticket` skill: view; a `findings.md` path given → read it (its `research/` counts as step 3's: reuse, don't redo).
2. `same-page` on the request, bugs too. Agreed → `request.md`, kept because specs say what each area does, not what was asked, and a revision or a later session needs the request itself:

   ````
   Agreed <YYYY-MM-DD> through `same-page`.

   ```text
   <`same-page`'s block, word for word>
   ```

   ## Since

   - <YYYY-MM-DD>: <a change to the agreed request, in a sentence or two>
   ````

   Handed over agreed by a calling skill → the first line names who agreed it and which skill handed it over, the fence the request as given. A secret in it (a token, password or key) → its name and where it's kept, never its value, since with a vault this file lands there. `## Since` starts with the first change to the agreed request (a `same-page` round on the checker's findings, or a revision), each later one at its end; a plan from before `request.md` was kept starts one under a line saying the request itself wasn't kept.
   Something broken (bug, error, failing test, incident, alert) with no findings given → `research` skill on it first; then plan the findings' recommended fix. Only a dependency upgrade (from `build`, outgrowing one PR) → no spec (`spec: none`): steps 3, 5, 6 and 7. Speccing an area as it is today, changing nothing → each spec says what the code does now (why: from its history, else `Open:`); no AC from any.
3. Research: with a vault, first `vault`'s lookup for the repos, features and topics the request touches, then the plans and research their hubs link that bear on it: where to start, not where to stop, so `research` still runs for each thing they leave open or stale and each the tasks will change code on, briefed with what the notes say so it checks rather than redoes. Run the `research` skill once per topic the specs or tasks need, each saved as `research/<topic>.md`, covering how it works here and the patterns to follow, versions in use and each upgrade needed with its breaking changes and where, the repos and domain areas touched with their specs (in the folders `${CLAUDE_PLUGIN_ROOT}/bin/specs-dir.sh <repo path>` prints), what tasks should reuse, and any choice only trying settles.
4. Write `specs/<area>.md` for each area the request touches and each other area's spec it makes untrue, per [spec-file.md](spec-file.md), each started from:
   - Its path in the repo it ships in: the file specifying this area in a folder `specs-dir.sh <repo path>` prints, whatever its name (a dated or per-change spec counts; several → the newest, the others read as sources). None → the first folder printed, named as its specs are (`<area>.md` when named by area, or none yet).
   - That path on the base → its base version, fetched: `git show origin/<base>:<path>` (another repo: `git -C <its path>`; base: `${CLAUDE_PLUGIN_ROOT}/bin/default-branch.sh <path>`; no `origin` remote → local `<base>`). None, or a repo with no commits yet → an empty spec.
   - Then `<area> <repo folder name>@<origin/<base> commit> <path>` → `status.md`'s `spec:` line, replacing that area's entry (no `origin` → `<base>`'s local commit; no commits yet → `none`):

   ```
   ticket: <key | URL | none>
   spec: <none | draft | approved YYYY-MM-DD>[: <area> <repo>@<commit> <path>, …]
   from: <split branch | none>

   ## MRs

   - NN-<mr>[ (<ticket key | URL>)]: <todo | building | committed | open <url> | merged>
   ```

5. Tickets and tasks: read [tickets.md](tickets.md), with the [../ticket/templates.md](../ticket/templates.md) it writes tickets by, and [tasks.md](tasks.md), and revise.md's Split when `status.md` has a `from:` branch; each MR's ticket, then its tasks.
6. Check, once, over everything: a fresh subagent using `wbc:spec-checker`, at medium effort (never a fork or another agent: one that saw this conversation fills the gaps without noticing them), given only paths: this plan's folder, `${CLAUDE_SKILL_DIR}/spec-file.md`, `${CLAUDE_SKILL_DIR}/tickets.md`, `${CLAUDE_SKILL_DIR}/tasks.md`, and per repo it touches: its root, its spec folders and its related repos'. Fix each finding you agree with, in every file it reaches; don't rerun it, since your own check of the fixes is enough. Then the rest, and each `Open:` in the specs' Questions: one the request, the research or the code answers → settle it yourself, saying how in that spec's Questions; one only the user can answer → `same-page`, one question a reply, editing the files as answered (one changing the agreed request → `request.md` too). All settled → `spec: draft` → `spec: approved <date>`, keeping its entries. No walk through the specs.
7. Vault: save, handed the plan folder's path and its note `<name>.md`: what the plan is for, in a sentence or two; `## Files`, relative links to `request.md`, `status.md` and each spec; `## Branches`, each MR's `branch:` (`review` finds a PR's plan by it); `repos` from the tasks' `repo:`; `tickets` from `status.md`; `about`, the feature's hub from `ticket:`, if any, and each vault research note the plan rests on. Reply: folder and spec paths; tickets in merge order with title, repo, branch, task count; next step: `build`. Nothing to build → say `build` closes it.

Filing or linking, only when asked: `ticket` skill, each ticket file as written, the plan's `ticket:` its parent; its key → its MR's line, and the `branch:` of tasks files not started; then save as in step 7.
