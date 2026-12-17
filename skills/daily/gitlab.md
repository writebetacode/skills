GitLab's commands, used as SKILL.md's Sources says; `threads` and `comments` are in review's [../review/gitlab.md](../review/gitlab.md).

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
