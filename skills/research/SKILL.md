---
name: research
description: Find something out, cited, changing nothing. Use when asked how something works here, which pattern to follow, versions in use or whether an approach would work; to debug a bug, error, failing test, incident or alert; or for findings or a postmortem.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

Change nothing; write only a broken thing's folder below; ask nothing beyond `same-page`.

Called by `plan` or `prompt-writer`: the request is agreed, so no `same-page`; reply to the caller. Else, before any lookup: one reading ("What Next.js version are we on?") → go; several ("look into auth": provider? bug? audit?) → `same-page`, then research the agreed request.

Something broken to track down (bug, error, failing test, incident, alert) → read [investigate.md](investigate.md); a failing CI test handed over by `build` → [handover.md](handover.md). Its folder: `<${CLAUDE_PLUGIN_ROOT}/bin/record-dir.sh --write research>/<name>/` (exits 2 → stop), `<name>` 2–4 kebab-case words, not already there; asked to carry one on → its folder, as it stands.

Edit/Write refused on a main-checkout `.ai/` file (worktree session) → Bash, each a plain command: `mkdir -p <folder>`, then the whole file via `cat > <file> <<'<TAG>'`, `<TAG>` in no line of it. Refused too, or `ai-dir.sh` fails again → say you can't reach the main checkout; stop. Never the worktree's copy.

After writing or editing a `.md` file: `${CLAUDE_PLUGIN_ROOT}/bin/lint-md.sh <file>…`; fix what it prints, rerun until clean.

Related repos: `${CLAUDE_PLUGIN_ROOT}/bin/related-repos.sh` (name, path, how). Debug tools: that section of the `CLAUDE.md` and `CLAUDE.local.md` in `${CLAUDE_PLUGIN_ROOT}/bin/main-checkout.sh`'s checkout.

## Questions

Reply with only the report; write no files outside an experiment's worktree.

Dig where the answer lives: code, docs, web, connected tools. Independent lines too big to read yourself → parallel `Explore` subagents, each briefed with the request, its line, where to start, "change nothing", and this template. They locate; read what each cites before relying on it.

Only trying answers it (will X work here, what breaks if Y, which of two approaches is smaller) → experiment: `git worktree add --detach ${TMPDIR:-/tmp}/research-<name> HEAD`; there, the least change that answers it; run what proves it (tests, build, a script). Cite each command and its output. Then `git worktree remove --force` it and stop each process you started; keep nothing.

- Existing patterns beat generic best practice; conflicting ones → report both.
- Read versions in use (manifests, lockfiles) before external docs; use docs for those versions; newer → Adjacent.

Use exactly:

```
## Request

<agreed via same-page, or as given; say which>

## Answer

<cited>

## Assumptions

- <claim>. Why: <reason>

## Adjacent

- <finding> [citation]

## Not found

- <what>. Tried: <what you checked>
```

- Empty section: "None."
- Citations: `path:line`, URL, or command + output.
- Following an existing pattern is a finding, not an assumption.
- Cut words, never context; each item stands alone:
  - ✗ `Not found: refresh logic`
  - ✓ `Not found: where expired session tokens refresh. Tried: grep "refresh" in src/auth, auth middleware, README.`
