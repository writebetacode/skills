With a vault (SKILL.md's vault line):

- The folder's `<name>` is no note's name either, since the plan's note takes it: `<this skill's base directory>/../../bin/vault-note.sh path <name>` must find none (exit 1; exit 0 prints the note that has it).
- At Plan step 7, after each revision, and after filing or linking tickets: `vault` skill, save, handed the plan folder's path and what its note `<name>.md` holds:
  - What the plan is for, in a sentence or two.
  - `## Files`: relative links to `request.md`, `status.md` and each spec in `specs/`.
  - `## Branches`: each MR's `branch:`, since that's how `review` finds a PR's plan.
  - `repos`: the tasks files' `repo:` lines.
  - `tickets`: `status.md`'s `ticket:` and the tickets on its MR lines.
  - `about`: the feature's hub, from `ticket:` (none → no feature hub), and each research note in the vault the plan rests on.
