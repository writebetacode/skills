No `tasks/`, or every MR `merged` → Close. Every MR `open` or `merged` → [land.md](land.md).

## MRs

1. Reply: the feature's MRs in merge order: NN, ticket title, repo, branch → base, task count, which ship together (`with:`). Ask to open them.
2. Approved → in NN order: base as in SKILL.md Task step 1; it changed since the branch was cut → rebase per land.md step 2. `pr` skill: open, with that base and the merge order of all the feature's MRs. All open → `pr` on each earlier one to add the later URLs. `status.md`: `open <url>`, then save per [vault.md](vault.md). Then land.md.

## Close

In each MR's repo, where SKILL.md says to work (your worktree, if you're in one): `<this skill's base directory>/../../bin/prune-merged.sh <its MRs' branch:>`; say what it kept and why. Then ask "Done? I'll archive `<folder>`." Yes → move it to `completed/<YYYY-MM-DD>-<name>/` beside it (target exists → stop), then save per vault.md. Never merge.
