#!/bin/sh
# Prints the ticket each PR or MR belongs to, for daily's standup and EOD, from JSON already fetched, so it makes no
# host call: a PR's or MR's object, or an array of them, on stdin, as `gh pr view --json
# url,title,body,headRefName,closingIssuesReferences` or GitLab's merge request list gives them. One line per PR or MR:
# `<url> <ticket>`, else `<url> none`. The ticket, first match: an issue GitHub says the PR closes; a closing word
# (close, fix or resolve, any tense) before `#<n>` or an issue URL in the body or description; a Jira-style key (2–10
# capital letters, a dash, digits) in the title, then the body or description; the ticket bin/branch-ticket.sh reads
# from its branch. A `#<n>` becomes that issue's URL in the PR's own repo (GitLab: /-/issues/<n>); a key stays a key.
# Exit 1: stdin isn't a PR's or MR's JSON.
# Usage: pr-ticket.sh < prs.json
bin=$(dirname "$0")/../../bin
us=$(printf '\037')
# One line per PR or MR, its fields split by \037 so an empty one stays a field: url, closed issue's URL, closing
# reference in the body, key, branch.
rows=$(jq -r '
  def body: .body // .description // "";
  def key: [match("\\b[A-Z]{2,10}-[0-9]+\\b"; "g").string] | first // "";
  (if type == "array" then .[] else . end)
  | [ (.url // .web_url // ""),
      ([.closingIssuesReferences[]?.url] | first // ""),
      (body | [match("\\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):?\\s+(#[0-9]+|https?://[^\\s)]+/issues/[0-9]+)"; "gi").captures[0].string] | first // ""),
      ((.title // "" | key) as $t | if $t != "" then $t else (body | key) end),
      (.headRefName // .source_branch // "") ]
  | join("\u001f")' 2>/dev/null) || { echo "pr-ticket.sh: stdin isn't a PR's or MR's JSON" >&2; exit 1; }
printf '%s\n' "$rows" | while IFS=$us read -r url closes said key branch; do
  [ -n "$url" ] || continue
  t=${closes:-${said:-$key}}
  if [ -z "$t" ] && [ -n "$branch" ]; then t=$("$bin/branch-ticket.sh" "$branch") || t=; fi
  case $t in
    '#'*)
      n=${t#\#}
      case $url in
        */-/merge_requests/*) t=${url%%/-/merge_requests/*}/-/issues/$n ;;
        */pull/*) t=${url%%/pull/*}/issues/$n ;;
      esac ;;
  esac
  echo "$url ${t:-none}"
done
