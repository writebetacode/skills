GitHub's commands, used as SKILL.md's Sources says; `threads` and `comments` are in review's [../review/github.md](../review/github.md).

| Need | Command |
| --- | --- |
| login | `gh api user --jq .login` |
| review requests | `gh search prs --review-requested=@me --state=open --limit 100 --json number,title,repository,url,createdAt` |
| your PRs | `gh search prs --author=@me --state=open --limit 100 --json number,title,repository,url,isDraft` |
| your PR details | each PR of yours: `gh pr view <n> --repo <owner/name> --json mergeable,reviewDecision,latestReviews,statusCheckRollup` (`CONFLICTING`, `CHANGES_REQUESTED`, `APPROVED`, failing checks; when `reviewDecision` is empty on an unprotected or stacked branch, read `latestReviews` states) |
| tickets | `gh search issues --assignee=@me --state=open --limit 100 --json number,title,repository,url,labels` |
| reviewed | `gh search prs --reviewed-by=@me --state=open --sort updated --limit 100 --json number,title,repository,url,author,createdAt`, skipping your own |
| head, reviews | `gh pr view <n> --repo <owner/name> --json headRefOid,reviews`: new pushes when your latest review's `commit.oid` isn't the head |
| PR state | `gh pr view <n> --repo <owner/name> --json state` |
| update PRs | `gh pr list --repo <owner/name> --state open --limit 200 --json number,title,url,headRefName`, keeping `headRefName` starting `dependabot/` or `renovate/` |
| replies owed | `gh api --paginate notifications`, skipping reasons `subscribed`, `ci_activity`; link: `subject.url` with `api.github.com/repos/` → `github.com/`, `/pulls/` → `/pull/` |
| activity | `gh api --paginate "users/<login>/events?per_page=100" --jq '.[] \| select((.created_at \| fromdate \| strflocaltime("%Y-%m-%d")) == "<day>") \| {type, repo: .repo.name, payload}'` |
