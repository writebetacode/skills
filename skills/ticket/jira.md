Jira, `acli`: only these commands and flags. A project key, type or status unknown or rejected → ask; never guess. A link type it lacks → a body line.

- `acli jira workitem view <key> --fields key,issuetype,summary,status,assignee,labels,parent,issuelinks,description --json`
- `acli jira workitem search --jql <jql> --limit 20 --json`
- `acli jira workitem create --project <KEY> --type <type> --summary <summary> --description-file <file> --assignee @me --json`; optionally `--label`, `--parent`
- `acli jira workitem edit --key <key> --yes`; optionally `--summary`, `--description-file`, `--labels`, `--remove-labels`, `--type`
- `acli jira workitem assign --key <key> --assignee <email|@me> --yes` (or `--remove-assignee`)
- `acli jira workitem comment create --key <key> --body-file <file>`
- `acli jira workitem transition --key <key> --status <status> --yes`
- link types: `acli jira workitem link type`
- `acli jira workitem link create --out <key> --in <key> --type <type> --yes` (`--out` blocks `--in`)
