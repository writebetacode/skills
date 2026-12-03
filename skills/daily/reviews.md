daily's own remote commands only from this table (`review` runs its own), plus `threads` and `comments` in [../review/github.md](../review/github.md) or [../review/gitlab.md](../review/gitlab.md) for your own PRs, each naming its PR's repo: `{owner}`/`{repo}` filled in, and `--repo` on `gh pr` and `glab mr` commands (GitHub: `<owner/name>`; GitLab: its `https://<host>/<path>` URL).

| Need | Command |
| --- | --- |
| GitHub: reviewed | `gh search prs --reviewed-by=@me --state=open --sort updated --limit 100 --json number,title,repository,url,author`, skipping your own |
| GitHub: head, reviews | `gh pr view <n> --repo <owner/name> --json headRefOid,reviews`; your latest review's `commit.oid` |
| GitLab: reviewed | `glab api --hostname <host> --paginate "merge_requests?scope=all&reviewer_username=<login>&state=opened&per_page=100"` (`sha`: head) |
| GitLab: your last word | `glab api --hostname <host> "projects/<url-encoded path>/merge_requests/<iid>/notes?sort=desc"`: your latest note, approvals included |

Then each PR you reviewed, and each review still active: [walk.md](walk.md).
