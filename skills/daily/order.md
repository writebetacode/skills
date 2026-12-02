Reviews in Today, in merge order: a PR before any that builds on it (its base is the other's branch, or its description or ticket names the other as a dependency, across repos too), since reviewing one first means reading it again once its base changes. A review whose request (its message, ping or description) says it's urgent goes first, after only the reviews it builds on.

Each review's branches and description: from what's gathered already where it has them, else from this table. Never add a flag not shown.

| Need | Command |
| --- | --- |
| GitHub: branches | `gh pr view <n> --repo <owner/name> --json baseRefName,headRefName,body` |
| GitLab: branches | a review request's todo `target`, or its reviewed list entry: `source_branch`, `target_branch`, `description`; neither → `glab api --hostname <host> "projects/<url-encoded path>/merge_requests/<iid>"` |
| Jira, when a source: a review's ticket | the key in its title, branch or description: `acli jira workitem view <key> --fields key,summary,description,issuelinks --json` |
