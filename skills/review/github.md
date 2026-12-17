GitHub, via `gh`. Never add a flag not shown. `{owner}`/`{repo}` stay literal; gh fills them.

| Operation | Command |
| --- | --- |
| view | `gh pr view <n> --json number,title,body,author,headRefName,baseRefName,headRefOid,state,url` |
| fetch-ref | `git fetch origin refs/pull/<n>/head` |
| threads | `gh api graphql --paginate --slurp -F owner='{owner}' -F name='{repo}' -F n=<n> -f query='query($owner:String!,$name:String!,$n:Int!,$endCursor:String){repository(owner:$owner,name:$name){pullRequest(number:$n){reviewThreads(first:100,after:$endCursor){pageInfo{hasNextPage endCursor} nodes{id isResolved isOutdated path line originalLine comments(first:100){nodes{databaseId author{login} body url createdAt}}}}}}}'` |
| comments | `gh pr view <n> --json comments` (general comments: no line, no resolved state) |
| batch | `gh api --method POST repos/{owner}/{repo}/pulls/<n>/reviews --input <json>`, then `reply` for each reply; unanchored → `gh pr comment <n> --body-file <file>` |
| reply | `gh api --method POST repos/{owner}/{repo}/pulls/<n>/comments/<thread's first comment databaseId>/replies -F body=@<file>`; to a general comment: `gh pr comment <n> --body-file <file>` |
| permalink | `<PR url before /pull/>/blob/<sha>/<path>#L<a>`, a range `#L<a>-L<b>` |
| approve | `"event": "APPROVE"` in `batch`; alone: `gh pr review <n> --approve` |
| resolve | `gh api graphql -F id=<thread id> -f query='mutation($id:ID!){resolveReviewThread(input:{threadId:$id}){thread{isResolved}}}'` |

`batch` JSON: the `batch.json` post.md's `to-post.sh` writes. A line the host still refuses fails the whole review → report it; stop; never resubmit without it.
