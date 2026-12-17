No `tasks/`, or every MR `merged` → Close. Every MR `open` or `merged` → [land.md](land.md).

## MRs

1. Reply: the feature's MRs in merge order: NN, ticket title, repo, branch → base, task count, which ship together (`with:`). Ask to open them.
2. Approved → in NN order: base as in SKILL.md Task step 1; it changed since the branch was cut → rebase per land.md step 2. `pr` skill: open, with that base. `status.md`: `open <url>`. All open → reply with their URLs in NN order, the order they merge in; then land.md.

## Close

In each MR's repo, where SKILL.md says to work (your worktree, if you're in one): `<this skill's base directory>/../../bin/prune-merged.sh <its MRs' branch:>`; say what it kept and why. Then ask "Done? I'll archive `<folder>`." Yes → move it to `completed/<YYYY-MM-DD>-<name>/` beside it (target exists → stop), then save per Vault. Never merge.

## Vault

With a vault (SKILL.md's vault line): `vault` skill, save. `build` only saves, never looks up: it builds from the approved specs and ticket alone. A plan's note is `<name>.md` in the plan folder.

- Archived (Close, after the move): the plan's note, `status: completed`. The move stays a plain `mv`: names are unique, so links to the note still hold.
