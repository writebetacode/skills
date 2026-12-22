#!/bin/sh
# Prints the tickets each PR or MR may belong to, for daily's standup and EOD, from JSON already fetched, so it makes
# no host call: a PR's or MR's object, or an array of them, on stdin, as `gh pr view --json
# url,title,body,headRefName,closingIssuesReferences` or GitLab's merge request list gives them. One line per PR or MR:
# `<url> <ticket>…`, every candidate once, in this order, else `<url> none`: the issues GitHub says it closes; each
# `#<n>`, issue URL or Jira-style key (2–10 capital letters, a dash, digits) in the title, then in the body or
# description; the ticket `wbc repo ticket` reads from its branch. All of them, since a key-shaped word that isn't
# a ticket (UTF-8, SHA-256) would otherwise hide the real one: the caller keeps the first that's one of its tickets.
# A `#<n>` becomes that issue's URL in the PR's own repo (GitLab: /-/issues/<n>); a key stays a key.
# Exit 1: stdin isn't a PR's or MR's JSON.
# Usage: pr-ticket.sh < prs.json
set -f  # candidates are words, never globs
bin=$(dirname "$0")/../../bin
us=$(printf '\037')
# One line per PR or MR, fields split by \037 so an empty one stays a field: url, branch, then each candidate.
rows=$(jq -r '
  def refs: [match("(?<![&\\w])#[0-9]+|https?://[^\\s)\\]>]+/issues/[0-9]+|\\b[A-Z]{2,10}-[0-9]+\\b"; "g").string];
  (if type == "array" then .[] else . end)
  | [ (.url // .web_url // ""), (.headRefName // .source_branch // "") ]
    + [.closingIssuesReferences[]?.url] + (.title // "" | refs) + (.body // .description // "" | refs)
  | join("\u001f")' 2>/dev/null) || { echo "pr-ticket.sh: stdin isn't a PR's or MR's JSON" >&2; exit 1; }
printf '%s\n' "$rows" | while IFS= read -r row; do
  url=${row%%"$us"*}
  [ -n "$url" ] || continue
  rest=${row#*"$us"}
  branch=${rest%%"$us"*}
  case $rest in *"$us"*) cands=${rest#*"$us"} ;; *) cands= ;; esac
  t=
  [ -z "$branch" ] || t=$("$bin/wbc" repo ticket "$branch") || exit 1
  [ "$t" != none ] || t=
  out=
  for c in $(printf '%s\n' "$cands" | tr "$us" ' ') $t; do
    case $c in
      '#'*)
        n=${c#\#}
        case $url in
          */-/merge_requests/*) c=${url%%/-/merge_requests/*}/-/issues/$n ;;
          */pull/*) c=${url%%/pull/*}/issues/$n ;;
        esac ;;
    esac
    case " $out " in *" $c "*) ;; *) out="${out:+$out }$c" ;; esac
  done
  echo "$url ${out:-none}"
done
