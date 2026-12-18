---
name: research
description: Find something out, cited, changing nothing. Use when asked how something works here, which pattern to follow, versions in use or whether an approach would work; to debug a bug, error, failing test, incident or alert; or for findings or a postmortem.
---

Before any text for a person (replies, questions, files, posts): invoke the `voice` skill, unless its rules are already in context. Never for text only an agent reads.

Change nothing but a bug's folder and the vault.

Called by `plan` or `prompt-writer`: no `same-page`. By `plan`: no vault lookup; one report per topic, each headed `# <topic>`, then `plan`'s next step in the same turn. Else, first, before any tool call: the user's own words have one reading ("What Next.js version are we on?") → go; several ("look into auth": provider? bug? audit?) → `same-page`, then research the agreed request.

Something broken → read [investigate.md](investigate.md), in a new folder, or one you're told to continue.

After writing or editing a `.md` file: `${CLAUDE_PLUGIN_ROOT}/bin/lint-md.sh <file>…`; fix what it prints, rerun until clean.

Vault (a `## Vault` section in the loaded `~/.claude/CLAUDE.md`; none → skip): `vault` skill, look up, before reading code or calling tools; `vault` skill, save, for each record written, moved or finished and each fact that changes what a hub says; after either, this skill's next step in the same turn. Its rules already in context → follow them, reading the file they name for that step; don't invoke it again.

After a compaction, read again each file your current step names before going on: only this file comes back by itself.

Each subagent you start: in the foreground (`run_in_background: false` where offered), its reply before your next step, since one in the background ends your turn and the turn its reply starts drops steps; only the background on offer → end your turn naming the step its reply resumes at.

Related repos: `${CLAUDE_PLUGIN_ROOT}/bin/related-repos.sh`. Debug tools: `## Debug tools` in `CLAUDE.md` and `CLAUDE.local.md` of `${CLAUDE_PLUGIN_ROOT}/bin/main-checkout.sh`'s checkout.

Answer from the code, docs, web and connected tools. Only trying settles it → experiment only in a copy: `${CLAUDE_PLUGIN_ROOT}/bin/scratch-worktree.sh add`, plus `--changes` when the uncommitted work bears on it (it carries staged, unstaged and new files); then `scratch-worktree.sh remove <path>` and stop each process you started.

## Questions

Repo patterns beat generic best practice; conflicting → report both. Docs for the versions in use; newer → Adjacent.

Reply with only the report:

```
## Request

<as agreed via same-page or as given; say which>

## Answer

<cited>

## Assumptions

- <claim>. Why: <reason>

## Adjacent

- <finding> [citation]

## Not found

- <what>. Tried: <what you checked>
```

Empty section: "None." Citations: `path:line`, URL, or command + output.

Not from `plan`, with a vault and worth keeping → first `${CLAUDE_PLUGIN_ROOT}/bin/vault-note.sh new research <2–4 words>` (exit 3 → another name), the report above `## My notes`, `path:line` as repo, file and name (lines drift), then `vault` save it with any earlier note it replaces.
