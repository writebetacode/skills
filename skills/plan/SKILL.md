---
name: plan
description: Plan work into specs, tickets and tasks a fresh checker confirms. Use when asked to plan, spec or scope work, plan a fix from findings, or split a branch.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

A change to an existing plan, asked or handed back by `build` → read [revise.md](revise.md). An unfinished plan, named or handed back by `build` as unapproved → carry on at its first step not done, judged from its folder (the request: `request.md`, if any; specs there, `spec: draft` → step 4's check). Splitting a branch → plan it as below, with [split.md](split.md).

Folder: `<${CLAUDE_PLUGIN_ROOT}/bin/record-dir.sh --write plan>/<name>/` (exits 2 → stop), `<name>` 2–4 kebab-case words, not already there, nor, with a vault, a note's ([vault.md](vault.md)); its files and their formats: [folder.md](folder.md).

Edit/Write refused on a main-checkout `.ai/` file (worktree session) → Bash, each a plain command: `mkdir -p <folder>`, then the whole file via `cat > <file> <<'<TAG>'`, `<TAG>` in no line of it. Refused too, or `ai-dir.sh` fails again → say you can't reach the main checkout; stop. Never the worktree's copy.

After writing or editing a `.md` file: `${CLAUDE_PLUGIN_ROOT}/bin/lint-md.sh <file>…`; fix what it prints, rerun until clean.

Vault (a `## Vault` section in the loaded `~/.claude/CLAUDE.md`; none → skip): `vault` skill, look up, before reading code or calling tools; `vault` skill, save, for each record written, moved or finished and each fact that changes what a hub says. Its rules already in context → follow them; don't invoke it again.

Related repos: `${CLAUDE_PLUGIN_ROOT}/bin/related-repos.sh` (name, path, how).

Ask the user things only in `same-page` rounds: the request, then each open choice the specs, tickets or tasks need that only they can answer. Never ask them to approve research, specs, tickets or tasks: they agreed the request up front, and the checker's fresh read stands in for their approval. Write only this folder, and the vault through `vault`; run no experiments yourself.

## Plan

1. Inputs only, nothing else before `same-page` (research before agreeing can chase the wrong request): ticket key or URL → `ticket` skill: view; a `findings.md` path given → read it (its `research/` counts as step 3's: reuse, don't redo).
2. `same-page` on the request, bugs too. Agreed → `request.md`. It's something broken (bug, error, failing test, incident, alert): no findings given → `research` skill on it first; then plan the findings' recommended fix. Only a dependency upgrade (from `build`, outgrowing one PR) → no spec (`spec: none`): steps 3, 6 and 7. Speccing an area as it is today, changing nothing → each spec says what the code does now (why: from its history, else `Open:`); no AC from any (step 6).
3. Research: with a vault, vault.md's look up first, saying what's still needed. Run the `research` skill once per topic the specs or tasks need, saving each as `research/<topic>.md`: how it works here; patterns to follow; versions in use and which dependencies need newer versions, to what version and each breaking change with where; other repos touched; the domain areas it touches and their specs, in the folders `${CLAUDE_PLUGIN_ROOT}/bin/specs-dir.sh <repo path>` prints; what the code already has that tasks should reuse; and any choice only trying settles.
4. Write `specs/<area>.md` for each area the request touches and each other area's spec it makes untrue: start each per [copy.md](copy.md), then write it per [spec-file.md](spec-file.md). Then check, once: a fresh subagent using `wbc:spec-checker`, at medium effort (never a fork or another agent: one that saw this conversation fills the gaps without noticing them), given only paths: this plan's folder, `${CLAUDE_SKILL_DIR}/spec-file.md`, `${CLAUDE_SKILL_DIR}/tickets.md`, `${CLAUDE_SKILL_DIR}/tasks.md`, and per repo it touches: its root, its spec folders and its related repos'. Fix each finding you agree with; don't rerun it, since your own check of the fixes is enough; the rest → step 5.
5. Settle the rest, and each `Open:` in the specs' Questions: one the request, the research or the code answers → settle it yourself, saying how in that spec's Questions; one only the user can answer → `same-page`, one question a reply, editing the specs as answered (an answer changing the agreed request → `request.md` too, per folder.md). Every finding and `Open:` settled → `status.md`'s `spec: draft` → `spec: approved <date>`, keeping its entries. No walk through the specs.
6. Tickets and tasks: read [tickets.md](tickets.md), with the [../ticket/templates.md](../ticket/templates.md) it writes tickets by, and [tasks.md](tasks.md), and [split.md](split.md) when `status.md` has a `from:` branch; each MR's ticket, then its tasks. Check again as in step 4, its brief also saying `only tickets and tasks`; fix and settle its findings as in steps 4 and 5.
7. Vault: save per vault.md. Reply: folder and spec paths; tickets in merge order with title, repo, branch, task count; next step: `build`. Nothing to build → say `build` closes it.

Filing or linking, only when asked: `ticket` skill, each ticket file as written, the plan's `ticket:` its parent; its key → its MR's line, and the `branch:` of tasks files not started; then save per vault.md.
