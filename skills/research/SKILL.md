---
name: research
description: Find something out, cited, changing nothing. Use when asked how something works here, which pattern to follow, versions in use or whether an approach would work; to debug a bug, error, failing test, incident or alert; or for findings or a postmortem.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

Change nothing; write only a broken thing's folder below, a kept answer's note in the vault, and what `vault` saves; ask nothing beyond `same-page`.

Called by `plan` or `prompt-writer`: the request is agreed, so no `same-page`; reply to the caller. `plan` keeps the report with the plan, so its answer gets no note. Else, before any lookup: one reading ("What Next.js version are we on?") → go; several ("look into auth": provider? bug? audit?) → `same-page`, then research the agreed request.

Something broken to track down (bug, error, failing test, incident, alert), or a failing CI test `build` hands over → read [investigate.md](investigate.md). Its folder: `<${CLAUDE_PLUGIN_ROOT}/bin/record-dir.sh --write research>/<name>/` (exits 2 → stop), `<name>` 2–4 kebab-case words, not already there; asked to carry one on → its folder, as it stands.

Edit/Write refused on a main-checkout `.ai/` file (worktree session) → Bash, each a plain command: `mkdir -p <folder>`, then the whole file via `cat > <file> <<'<TAG>'`, `<TAG>` in no line of it. Refused too, or `ai-dir.sh` fails again → say you can't reach the main checkout; stop. Never the worktree's copy.

After writing or editing a `.md` file: `${CLAUDE_PLUGIN_ROOT}/bin/lint-md.sh <file>…`; fix what it prints, rerun until clean.

Vault (a `## Vault` section in the loaded `~/.claude/CLAUDE.md`; none → skip): `vault` skill, look up, before reading code or calling tools; `vault` skill, save, for each record written, moved or finished and each fact that changes what a hub says. Its rules already in context → follow them; don't invoke it again.

With a vault, after any `same-page`, look up the question's names first. What comes back are leads: which files, tools and threads to start from and what was decided, never where to stop, since a note can be stale; answer from the code, docs, web and connected tools too. Evidence contradicting a note → answer from the evidence, and save the correction with its date.

Related repos: `${CLAUDE_PLUGIN_ROOT}/bin/related-repos.sh` (name, path, how). Debug tools: that section of the `CLAUDE.md` and `CLAUDE.local.md` in `${CLAUDE_PLUGIN_ROOT}/bin/main-checkout.sh`'s checkout.

## Questions

Reply with only the report, once any vault save is done.

Dig where the answer lives: code, docs, web, connected tools. Existing patterns beat generic best practice; conflicting ones → report both. Versions in use (manifests, lockfiles) before external docs, then docs for those versions; newer → Adjacent. Independent lines too big to read yourself → parallel read-only subagents (`Explore` in Claude Code) on the smallest model available, at low effort, each briefed with the request, its line, where to start, "change nothing", and the template below. They locate; read what each cites before relying on it.

Only trying answers it (will X work here, what breaks if Y, which of two approaches is smaller) → experiment in `git worktree add --detach ${TMPDIR:-/tmp}/research-<name> HEAD`: the least change that answers it; run what proves it (tests, build, a script), citing each command and its output. Then `git worktree remove --force` it and stop each process you started; keep nothing.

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

- Empty section: "None." Citations: `path:line`, URL, or command + output. Following an existing pattern is a finding, not an assumption.
- Cut words, never context; each item stands alone:
  - ✗ `Not found: refresh logic`
  - ✓ `Not found: where expired session tokens refresh. Tried: grep "refresh" in src/auth, auth middleware, README.`

With a vault, asked by anyone but `plan`, and the answer worth keeping → save before replying: `${CLAUDE_PLUGIN_ROOT}/bin/vault-note.sh new research <name>`, `<name>` 2–4 words for the question (exit 3 → another name: an earlier note stays as it is); the report above `## My notes`, each `path:line` as its repo, file and the name it points at, since lines drift and the vault spans repos. Then `vault` skill, save, handed its path and the hubs it's about. An earlier research note it replaces (a hub links it for the same question) → handed over too: `status` `replaced`, and a line under its properties linking this one; never deleted.
