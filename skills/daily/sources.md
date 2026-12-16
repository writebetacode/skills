Remote commands only from these tables and `threads` and `comments` in review's [../review/github.md](../review/github.md) or [../review/gitlab.md](../review/gitlab.md); never add a flag not shown. Each names its PR's repo: `{owner}`/`{repo}` filled in, `--repo` on `gh pr` and `glab mr` commands (GitHub: `<owner/name>`; GitLab: its `https://<host>/<path>` URL). `<day>`: YYYY-MM-DD, local time. A list as long as its limit may hold more: say so in the reply.

Update PRs, per active repo: host from `<this skill's base directory>/../../bin/host.sh` there (a worktree session's own repo: from the worktree, since Claude Code blocks commands run in its main checkout; exit 2, no `origin` → skip silently; exit 1 → `Not checked: <repo>: <why>`, never ask); `<owner/name>` from its `origin`. One refused → `Not checked`.

GitHub:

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

GitLab:

| Need | Command |
| --- | --- |
| login | `glab api --hostname <host> user` (`username`) |
| your MRs | `glab api --hostname <host> --paginate "merge_requests?scope=created_by_me&state=opened&per_page=100"` |
| tickets | `glab api --hostname <host> --paginate "issues?scope=assigned_to_me&state=opened&per_page=100"` |
| review requests, replies owed | `glab api --hostname <host> --paginate "todos?state=pending&per_page=100"`: `action_name` `review_requested` → review, else reply owed |
| reviewed | `glab api --hostname <host> --paginate "merge_requests?scope=all&reviewer_username=<login>&state=opened&per_page=100"` |
| your last word | `glab api --hostname <host> "projects/<url-encoded path>/merge_requests/<iid>/notes?sort=desc"`: new pushes when a system note adding commits is newer than your latest note, approvals included |
| MR state | `glab api --hostname <host> "projects/<url-encoded path>/merge_requests/<iid>"` (`state`) |
| update MRs | `glab api --hostname <host> --paginate "projects/<url-encoded path>/merge_requests?state=opened&per_page=100"`, keeping `source_branch` starting `dependabot/` or `renovate/` |
| activity | `glab api --hostname <host> --paginate "events?after=<day-2>&before=<day+2>"` (`created_at` is UTC) |

Jira:

| Need | Command |
| --- | --- |
| login | `acli jira auth status` |
| tickets | `acli jira workitem search --jql "assignee = currentUser() AND statusCategory != Done ORDER BY priority DESC" --limit 20 --fields key,summary,status,priority --json`; link `https://<site>/browse/<key>`, `<site>`: the site `login` shows, else unlinked |
| account id | `acli jira workitem search --jql "assignee = currentUser() ORDER BY updated DESC" --limit 1 --fields assignee --json` (`fields.assignee.accountId`; empty → `acli jira workitem search --jql "reporter = currentUser() ORDER BY updated DESC" --limit 1 --fields reporter --json`, reading `fields.reporter.accountId`) |
| activity | with `<accountId>` from `account id`: `acli jira workitem search --jql "issuekey in updatedBy('<accountId>', '<day>', '<day>')" --limit 50 --fields key,summary,status --json`; no account id found → `acli jira workitem search --jql "(assignee = currentUser() OR reporter = currentUser() OR status CHANGED BY currentUser()) AND updated >= '<day>' AND updated < '<day+1>'" --limit 50 --fields key,summary,status --json` |
