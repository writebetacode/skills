Jira's commands, used as SKILL.md's Sources says.

| Need | Command |
| --- | --- |
| login | `acli jira auth status` |
| tickets | `acli jira workitem search --jql "assignee = currentUser() AND statusCategory != Done ORDER BY priority DESC" --limit 20 --fields key,summary,status,priority --json`; link `https://<site>/browse/<key>`, `<site>`: the site `login` shows, else unlinked |
| account id | `acli jira workitem search --jql "assignee = currentUser() ORDER BY updated DESC" --limit 1 --fields assignee --json` (`fields.assignee.accountId`; empty → `acli jira workitem search --jql "reporter = currentUser() ORDER BY updated DESC" --limit 1 --fields reporter --json`, reading `fields.reporter.accountId`) |
| activity | with `<accountId>` from `account id`: `acli jira workitem search --jql "issuekey in updatedBy('<accountId>', '<day>', '<day>')" --limit 50 --fields key,summary,status --json`; no account id found → `acli jira workitem search --jql "(assignee = currentUser() OR reporter = currentUser() OR status CHANGED BY currentUser()) AND updated >= '<day>' AND updated < '<day+1>'" --limit 50 --fields key,summary,status --json` |
