GitHub, via `gh`: an operation not listed here is its plain `gh` command; one listed, never with a flag it doesn't show.

- draft: `gh pr ready <n> --undo`
- checks: `gh pr checks <n> --watch --fail-fast`, in the background until it exits (a shell timeout isn't a failure): exit 0 or "no checks reported" → passed; else failed.
- failed jobs: `gh run list --commit <head sha> --status failure --json databaseId,name,url`
- ci-log: `gh run view <databaseId> --log-failed`
- merge: squash, `gh pr merge <n> --repo <host/owner/name> --squash --subject <subject> --body-file <file> --delete-branch`; merge commit, `gh pr merge <n> --repo <host/owner/name> --merge --delete-branch`. `--repo` (from the PR's `url`) keeps `--delete-branch` from switching and force-deleting the local branch and its worktree before `wbc branch prune` can check them.
