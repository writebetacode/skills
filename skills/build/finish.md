No `tasks/`, or every MR `merged` → Close. Every MR `open` or `merged` → [land.md](land.md). A `committed` MR in a repo with no `origin` is never opened: they've said go, or that they've looked it over → SKILL.md's Go now, never a second ask; else the stop `wbc next` gives.

## MRs

1. Reply: the MRs in merge order (NN, ticket title, repo, branch → base, task count, `with:`); ask to open them.
2. Approved → in NN order, each in the checkout `<this skill's base directory>/../../bin/wbc branch checkout <plan> <NN-mr>` prints, run when its turn comes, since a plan's MRs share one (exit 1 → its words; stop): base and rebase per land.md step 2; `pr` skill: open, with that base; `status.md`: `open <url>`. Then reply with their URLs in merge order; then land.md.

## Close

In each MR's repo, from its main checkout (`<this skill's base directory>/../../bin/wbc repo main`), since the plan's own goes too: `<this skill's base directory>/../../bin/wbc branch prune <its MRs' branch:>` (no `origin` → `--base <their base:>` first). Ask "Done? I'll archive `<folder>`." (one in an idea's folder stays: "I'll mark `<folder>` completed.") Yes → `<this skill's base directory>/../../bin/wbc vault archive <folder>` (exit 1 → its words; stop); save its note, `<name>.md` in the path it printed, `status: completed`.
