No `tasks/`, or every MR `merged` → Close. Every MR `open` or `merged` → [land.md](land.md).

## MRs

1. Reply: the feature's MRs in merge order: NN, ticket title, repo, branch → base, task count, which ship together (`with:`). Ask to open them.
2. Approved → in NN order: base as in SKILL.md Task step 1; it changed since the branch was cut → rebase per land.md step 2. `pr` skill: open, with that base and the merge order of all the feature's MRs. All open → `pr` on each earlier one to add the later URLs. `status.md`: `open <url>`, then save per Vault below. Then land.md.

## Close

In each MR's repo, where SKILL.md says to work (your worktree, if you're in one): `<this skill's base directory>/../../bin/prune-merged.sh <its MRs' branch:>`; say what it kept and why. Then ask "Done? I'll archive `<folder>`." Yes → move it to `completed/<YYYY-MM-DD>-<name>/` beside it (target exists → stop), then save per Vault. Never merge.

## Vault

With a vault (SKILL.md's vault line): `vault` skill, save. `build` only saves, never looks up: it builds from the approved specs and ticket alone. A plan's note is `<name>.md` in the plan folder.

- A PR opened or merged (a plan MR's `status.md` line became `open <url>` or `merged`, or a request's or findings' PR): on its feature's hub, found from its ticket (the MR line's, else `status.md`'s `ticket:`, else the branch's; none → its repo's hub), a line: its title (a plan's: its ticket file's), opened or merged, the PR's full link, the date, and for a plan a link to its note, whose `updated` becomes today. A merge whose hub has an `opened` line for that PR URL updates that line in place to `merged`, with the merge date.
- Archived (Close, after the move): the plan's note, `status: completed`, and under `## Files` a line per spec on `status.md`'s `spec:` line: its path in its repo as a full link on the default branch, since the repo's copy is the one kept current: `permalink` in [../review/github.md](../review/github.md) or [../review/gitlab.md](../review/gitlab.md), from the PR's URL (`view` on its MR's `branch:`), `<default>` for `<sha>`, no line anchor; `<default>` from `<this skill's base directory>/../../bin/default-branch.sh <repo path>`. No `origin` remote or no remote PR URL → each spec's path on `<default>` in the repo, as plain text. The plan's own copies stay as approved. The move stays a plain `mv`: names are unique, so links to the note still hold.
