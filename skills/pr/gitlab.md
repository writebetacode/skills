GitLab, via `glab` ≥1.115.0; never add a flag not shown.

- merged: `glab mr list --merged --output json`
- view: `glab mr view <branch> --output json`
- issue: `glab issue view <n> --output json`
- user: `glab api user | jq -r .username`
- create: `glab mr create --yes --title <title> --description-file <file> --target-branch <base> --assignee <user>`, plus `--draft` if asked
- edit-body: `glab mr update <iid> --description-file <file>`
- edit-title: `glab mr update <iid> --title <title>`, plus `--draft` on a draft, else it drops the draft prefix
- draft: `glab mr update <iid> --draft`
- ready: `glab mr update <iid> --ready`
- edit-base: `glab mr update <iid> --target-branch <branch>`
- checks: `glab ci status --branch <branch> --wait`, in the background until it exits (a shell timeout isn't a failure): passed/success or no pipeline → passed; else failed.
- failed jobs: `glab ci get --branch <branch> --with-job-details --output json`, its jobs whose `status` is `failed`
- ci-log: `glab ci trace <job id>`
- merge: squash, `glab mr merge <iid> --yes --auto-merge=false --squash --squash-message "$(cat <file>)" --remove-source-branch`; merge commit, the same without `--squash` and `--squash-message`. Without `--auto-merge=false` it only sets auto-merge and returns.
