Moving records between each repo's `.ai/` and the vault: each move listed at SKILL.md step 8, old path and new, then done with `mv` at [write.md](write.md) step 3.

## In

Per repo in this run, its `plan`, `research` and `reviews` folders from `<this skill's base directory>/../../bin/ai-dir.sh <area> <repo>`, which makes nothing. `<repo-name>`: the name its hub has or gets in this run ([hubs.md](hubs.md)), never `repo-name.sh` alone, which can't see a hub this run hasn't written yet.

- `plan/<name>/` → `<vault>/plans/<name>/`; `plan/completed/<date>-<name>/` → `<vault>/plans/completed/<date>-<name>/`.
- `research/<name>/` → `<vault>/research/<name>/`.
- A review file → `<vault>/reviews/<repo-name>/<state>/<repo-name>-<number>.md`, an older `<number>.md` renamed. `<state>`: its folder when that's `merged/` or `closed/`; else the PR's, from `view` in [../review/github.md](../review/github.md) or [../review/gitlab.md](../review/gitlab.md), run in the repo (host: `<this skill's base directory>/../../bin/host.sh`): open or can't tell → `active`. A new state → `<this skill's base directory>/../../bin/vault-note.sh set <its new path> status <state>` after the move.
- A review whose name the vault already has → left, named in the reply: it's a second file for the same PR, theirs to merge or drop, since `review` only ever opens `<repo-name>-<number>.md`.
- A plan or research name the vault has (a rerun: `vault-note.sh path <name>` exits 0) or this run gives (a hub, a ported note, another move) → `<name>-<repo-name>`, shown. A folder's name is its own note's, a date in front aside.
- Anything else there → left, named in the reply: skills stop on that repo until they move it.
- After moving a repo's records into the vault, remove any emptied area folders left behind (`plan/completed`, `plan`, `research`, `reviews/active`, `reviews/merged`, `reviews/closed`, `reviews`, removing a lone `.DS_Store` if empty otherwise). If nothing remains in `.ai/` besides `.ai/.gitignore` and `.DS_Store`, remove those and `.ai/` too, and say so in the reply (turning the vault off later recreates `.ai/.gitignore` via `ai-dir.sh --write`). Never touch any folder that still holds files.

After write.md step 5, each record moved in, so it gets its hub lines:

- A plan or research folder: first its note, made in it with `vault-note.sh new <plan or research> <name> <its folder>`, since made by name alone a completed plan's note lands in a new folder outside `completed/`, where `build` takes it for an open plan. Then the `vault` skill, save, on that note.
- A review: the `vault` skill, save, on it, since a merged or closed one never runs through `review` again.

## Out

Asked to turn the vault off. Finished records, hubs and to-dos stay.

- Each plan outside `plans/completed/` → `<ai-dir.sh plan <path>>/<name>/`, `<path>` being the main checkout (`<this skill's base directory>/../../bin/main-checkout.sh`) for the `repo:` in the `tasks/` file of the first MR in `status.md` not marked `merged` (or the last MR if all are `merged`). No `tasks/` yet → this run's repo whose hub its note's `repos` names first.
- Each review in `reviews/<repo-name>/active/` → `<ai-dir.sh reviews <repo>>/active/`, `<repo>` this run's repo of that name.
- No such checkout, or the target taken → left, said.
- Shown as `ai-dir.sh` prints them. Written: `ai-dir.sh --write` first, never a plain `mkdir` in its place, since it keeps `.ai/.gitignore` holding `*`; then `mkdir -p` the target's folder, which `--write` doesn't make; then `mv`.
- Then `## Vault` comes out of `~/.claude/CLAUDE.md` at write.md step 4, shown first.
