GitHub, via `gh`. An operation the skills name with no row below (`view`, `merged`, `create`, `edit-body`, `edit-title`, `ready`, `edit-base`, `issue`, `user`, `ci-log`) is its plain `gh` command (`gh pr view`, `gh pr list --state merged`, `gh pr create --assignee @me`, `gh api user`, `gh run view --log-failed`…), with `--json` for the fields the step reads and only flags its `--help` lists. A row's command: never add a flag not shown.

| Operation | Command |
| --- | --- |
| draft | `gh pr ready <n> --undo` |
| checks | `gh pr checks <n> --watch --fail-fast`, in the background until it exits (CI can outlast the shell's timeout; a timeout isn't a failure): exit 0 → passed; "no checks reported" → passed; else failed |
| failed jobs | `gh run list --branch <branch> --commit <head sha> --status failure --limit 20 --json databaseId,name,url` (none for checks outside GitHub Actions) |
| merge | squash: `gh pr merge <n> --repo <host/owner/name> --squash --subject <subject> --body-file <file> --delete-branch`; merge commit: `gh pr merge <n> --repo <host/owner/name> --merge --delete-branch` |

`--repo` (`<host/owner/name>` from the PR's `url`) keeps `gh pr merge` off local branches and worktrees: without it, `--delete-branch` also switches branch, force-deletes the local one and removes a worktree holding it, before merge.md's cleanup can check anything.
