#!/bin/sh
# Prints where each GitHub PR given stands, one gh call per PR (back-to-back searches tripped GitHub's rate limit):
#   <url> ci=<pass|fail|pending|none> review=<approved|changes|pending|none> merge=<ok|conflict|unknown> draft=<yes|no>
#   ticket=<url|key,…|none>
# ci: any check failed → fail, else any still running → pending, else pass; none with no checks. review: GitHub's
# decision, else (no review required) the latest reviews: changes asked → changes, else approved → approved, else
# comments only → pending; none with no reviews. ticket: the candidates pr-ticket.sh reads from the same call's JSON, comma-separated. A PR it
# can't read: `<url> not-checked: <why>`.
# Usage: pr-state.sh <pr url>...
[ $# -gt 0 ] || { echo "usage: pr-state.sh <pr url>..." >&2; exit 1; }
for url; do
  err=$(mktemp "${TMPDIR:-/tmp}/wbc.XXXXXX") || exit 1
  if json=$(gh pr view "$url" --json statusCheckRollup,reviewDecision,latestReviews,mergeable,isDraft,url,title,body,headRefName,closingIssuesReferences 2>"$err"); then
    ticket=$(printf '%s\n' "$json" | "$(dirname "$0")/pr-ticket.sh" | cut -d' ' -f2- | tr ' ' ',')
    printf '%s\n' "$json" | jq -r --arg u "$url" --arg t "${ticket:-none}" '
      [.statusCheckRollup[]? | if .__typename == "StatusContext" then .state else (if .status == "COMPLETED" then .conclusion else "PENDING" end) end] as $c
      | (if ($c | length) == 0 then "none"
         elif any($c[]; . == "FAILURE" or . == "ERROR" or . == "TIMED_OUT" or . == "CANCELLED" or . == "ACTION_REQUIRED" or . == "STARTUP_FAILURE") then "fail"
         elif any($c[]; . != "SUCCESS" and . != "NEUTRAL" and . != "SKIPPED") then "pending"
         else "pass" end) as $ci
      | [.latestReviews[]?.state] as $r
      | ({"APPROVED": "approved", "CHANGES_REQUESTED": "changes", "REVIEW_REQUIRED": "pending"}[.reviewDecision // ""]
         // (if any($r[]; . == "CHANGES_REQUESTED") then "changes" elif any($r[]; . == "APPROVED") then "approved"
             elif ($r | length) > 0 then "pending" else "none" end)) as $rev
      | ({"MERGEABLE": "ok", "CONFLICTING": "conflict"}[.mergeable // ""] // "unknown") as $m
      | "\($u) ci=\($ci) review=\($rev) merge=\($m) draft=\(if .isDraft then "yes" else "no" end) ticket=\($t)"'
  else
    echo "$url not-checked: $(head -1 "$err")"
  fi
  rm -f "$err"
done
