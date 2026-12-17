GitLab, `glab` ≥1.115.0: only these commands and flags. Another repo → `--repo <path>` on `glab issue`; in `glab api`, its URL-encoded path as `:id`, plus `--hostname <host>`.

- user: `glab api user | jq -r .username`
- project id: `glab repo view [<path>] --output json --jq .id`
- `glab issue view <n> --output json`
- `glab issue list --per-page 20 --output json`; optionally `--search`, `--assignee <user|@me>`, `--label`, `--closed` or `--all`
- `glab issue create --yes --title <title> --description-file <file> --assignee <user>`; optionally `--label`, `--epic <id>` (parent epic `&<id>`), `--linked-issues <iid,…> --link-type <relates_to|blocks|is_blocked_by>` (one type; others → link)
- `glab issue update <n>`; optionally `--title`, `--description-file`, `--label`, `--unlabel`, `--assignee +<user>` or `-<user>` (bare replaces all)
- link: `glab api projects/:id/issues/<n>/links -F target_project_id=<project id> -F target_issue_iid=<other> -f link_type=<relates_to|blocks|is_blocked_by>`
- `glab issue note <n> --message "$(cat <file>)"`
- `glab issue close <n>`, `glab issue reopen <n>`
