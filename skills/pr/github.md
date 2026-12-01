GitHub, via `gh`. Never add a flag not shown.

| Operation | Command |
| --- | --- |
| merged | `gh pr list --state merged --limit 20 --json title` |
| view | `gh pr view <branch> --json number,title,body,state,isDraft,url,baseRefName,author` |
| user | `gh api user --jq .login` |
| issue | `gh issue view <n> --json title,url` |
| create | `gh pr create --title <title> --body-file <file> --base <base> --head <branch> --assignee @me`, plus `--draft` if asked |
| edit-body | `gh pr edit <n> --body-file <file>` |
| edit-title | `gh pr edit <n> --title <title>` |
| draft | `gh pr ready <n> --undo` |
| ready | `gh pr ready <n>` |
| edit-base | `gh pr edit <n> --base <branch>` |
| checks | `gh pr checks <n> --watch --fail-fast`, in the background until it exits (CI can outlast the shell's timeout; a timeout isn't a failure): exit 0 → passed; "no checks reported" → passed; else failed |
| failed jobs | `gh run list --branch <branch> --commit <head sha> --status failure --limit 20 --json databaseId,name,url` (none for checks outside GitHub Actions) |
| ci-log | `gh run view <databaseId> --log-failed` |
| merge | squash: `gh pr merge <n> --repo <host/owner/name> --squash --subject <subject> --body-file <file> --delete-branch`; merge commit: `gh pr merge <n> --repo <host/owner/name> --merge --delete-branch` |

`--repo` (`<host/owner/name>` from the PR's `url`) keeps `gh pr merge` off local branches and worktrees: without it, `--delete-branch` also switches branch, force-deletes the local one and removes a worktree holding it, before merge.md's cleanup can check anything.
