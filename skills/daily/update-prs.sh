#!/bin/sh
# Prints the open dependency-update PRs (Dependabot's or Renovate's: a branch starting dependabot/ or renovate/) in each
# repo you're active in (active-repos.sh), listed by the host file's `update PRs` row: `<checkout> <url> <title>` per
# PR; `limit <checkout>` when GitHub's list came back full, so some may be missing; `not-checked <checkout>: <why>`
# for a repo whose host it can't tell or whose list it can't read. A repo with no origin is skipped.
# Usage: update-prs.sh
# Absolute, since it runs host.sh from inside each repo.
bin=$(cd "$(dirname "$0")/../../bin" && pwd -P)
"$(dirname "$0")/active-repos.sh" | while IFS= read -r checkout; do
  host=$(cd "$checkout" && "$bin/host.sh" 2>/dev/null)
  case $? in 0) ;; 2) continue ;; *) echo "not-checked $checkout: can't tell whether origin is on GitHub or GitLab"; continue ;; esac
  url=$(git -C "$checkout" remote get-url origin)
  # git@host:a/b.git, ssh://git@host:22/a/b, https://user@host/a/b.git → host and a/b
  hp=$(printf '%s\n' "$url" | sed -E 's#^[a-z+]+://##; s#^[^@/]*@##; s#:[0-9]+/#/#; s#:#/#; s#\.git/?$##; s#/+$##')
  name=$(cd "$checkout" && "$bin/host.sh" --name) path=${hp#*/}
  err=$(mktemp "${TMPDIR:-/tmp}/wbc.XXXXXX") || exit 1
  if [ "$host" = github ]; then
    # GitHub Enterprise by its host; github.com, or a name with no dot (an SSH alias ssh -G left as it was), by owner/name.
    case $name in github.com) ;; *.*) path=$name/$path ;; esac
    if list=$(gh pr list --repo "$path" --state open --limit 200 --json number,title,url,headRefName 2>"$err"); then
      printf '%s\n' "$list" | jq -r --arg c "$checkout" \
        '.[] | select(.headRefName | startswith("dependabot/") or startswith("renovate/")) | "\($c) \(.url) \(.title)"'
      [ "$(printf '%s\n' "$list" | jq length)" -ge 200 ] && echo "limit $checkout"
    else
      echo "not-checked $checkout: $(head -1 "$err")"
    fi
  else
    enc=$(printf '%s' "$path" | sed 's|/|%2F|g')
    if list=$(glab api --hostname "$name" --paginate "projects/$enc/merge_requests?state=opened&per_page=100" 2>"$err"); then
      printf '%s\n' "$list" | jq -rs --arg c "$checkout" \
        'add // [] | .[] | select(.source_branch | startswith("dependabot/") or startswith("renovate/")) | "\($c) \(.web_url) \(.title)"'
    else
      echo "not-checked $checkout: $(head -1 "$err")"
    fi
  fi
  rm -f "$err"
done
