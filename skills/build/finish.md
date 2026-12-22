No `tasks/`, or every MR `merged` → Close. None `committed`, one or more `open` → [land.md](land.md), whatever is still `todo`. A `committed` MR in a repo with no `origin` is never opened: they've said go, or that they've looked it over → SKILL.md's Go now, never a second ask; else the stop `wbc next` gives.

## MRs

1. Reply: the `committed` MRs as `<this skill's base directory>/../../bin/wbc plan order <plan>` lists them, each with its ticket's title, repo, task count and `with:`; ask to open them.
2. Approved → in NN order, each in the checkout `<this skill's base directory>/../../bin/wbc branch checkout <plan> <NN-mr>` prints (exit 1 → its words; stop): base and rebase per land.md step 2; `pr` skill: open, with that base; `<this skill's base directory>/../../bin/wbc plan mark <plan> <NN-mr> open <url>`. Then reply with their URLs in merge order; then land.md.

## Close

In each MR's repo: `<this skill's base directory>/../../bin/wbc branch prune <its MRs' branch:>`, which takes each one's checkout too (no `origin` → `--base <their base:>` first). Ask "Done? I'll archive `<folder>`." (one in an idea's folder stays: "I'll mark `<folder>` completed.") Yes → save `<folder>`, `--finished`, with the hub lines it changes: the save marks it completed and archives it (exit 1 → do as it says).
