`tasks/NN-<mr>.md`: the how, terse, reusing what the repo has, the way it does things now. An MR: one branch in one repo, built by one AI tool, that works and ships alone; spanning repos, specs included → one each, naming the others in `with:`; a repo with no `origin` → one per tool for all its work.

```
# <NN>: <ticket title>

repo: <name> <local path>
branch: <type>/<ticket>-<short-name>
base: <branch>
cli: <claude | agy>
needs: <NN, … | none>
with: <NN, … | none>

## 1. <task: one commit>

<how; why, where not obvious>

- [ ] <one of its ticket's ACs, verbatim>
```

- Each ticket AC under exactly one task, each task with one; never a tests-only or code-only task: `build` tests and codes each AC in one commit.
- `repo:` path: `<this skill's base directory>/../../bin/wbc repo main <path>`; another repo's: related repos, else ask.
- `base:` an earlier MR's branch when this MR needs its code, or when the plan has specs in this repo, since they're all on its first MR's branch; else, or when it needs two that don't build on each other, since it waits for both to merge, the name `<this skill's base directory>/../../bin/wbc repo default-branch <repo path>` prints.
- `cli:` the tool agreed for this MR, by the command that opens its line in `<this skill's base directory>/../../bin/wbc ai list`; else the one marked `this one`; none marked → no `cli:` line.
- `needs:` each earlier MR whose code its tasks build on; `none` when it shares only their specs, so they can be built side by side.
- `branch:` ticket: the MR's, else the plan's; none → `<type>/<short-name>`.
- A dependency the change needs newer (never an unrelated bump): its own task, first in its MR, with the bump ACs; one whose breaking changes reach untouched code → its own MR first, where there's an `origin`.
