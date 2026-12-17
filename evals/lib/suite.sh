#!/bin/sh
# suite.sh [--old] [--tag <skill>]... [--case <case>]...: this repo's eval cases on the model each case names
# (Haiku). No tag or case: the whole suite, one run each, 8 at a time, capped at $1. Else those cases, 3 runs each:
# each tag's in a call of its own, and each case's (a name or a glob, since the eval takes one --case a call), each
# call capped at $0.50. --old: on the old text, a worktree of origin/<default> with this branch's evals/ copied in
# (old-text.sh, as ramp.sh --old), to compare.
# Prints `<case> <passed>/<runs> $<cost>` per case, under each case short of all its runs the runs that slipped
# (trace kept, to find out why; a passing run's temp folder goes) and the checks they failed, then the total.
# Exit 1: a case fell short. Exit 3: no verdict (a call gave no result, or a run erred or hit the cost cap).
set -u
use="usage: suite.sh [--old] [--tag <skill>]... [--case <case>]..."
here=$(cd "$(dirname "$0")/../.." && pwd -P)
. "$here/evals/lib/old-text.sh"
command -v jq >/dev/null || { echo "suite.sh needs jq" >&2; exit 3; }
old= tags= cases=
while [ $# -gt 0 ]; do
  case $1 in
    --old) old=1; shift ;;
    --tag | --case) [ -n "${2:-}" ] || { echo "$use" >&2; exit 3; }
      if [ "$1" = --tag ]; then tags="$tags $2"; else cases="$cases $2"; fi; shift 2 ;;
    *) echo "$use" >&2; exit 3 ;;
  esac
done
dir=$here
[ -z "$old" ] || dir=$(old_text "$here") || { echo "couldn't make the old text's worktree" >&2; exit 3; }
trust=$(trust_flag "$dir" "$here")
tmp=$(mktemp -d "${TMPDIR:-/tmp}/suite.XXXXXX") || exit 3
trap 'rm -r "$tmp"' EXIT
# run <result name> <runs> <cap> <at a time> <eval args>...
run() {
  n=$1 runs=$2 cap=$3 j=$4; shift 4
  claude plugin eval "$dir" --scaffold --allow-tools Bash Write Edit --runs "$runs" -j "$j" --ablation none \
    --max-cost-usd "$cap" $trust --keep-temp --json "$tmp/$n.json" "$@" >/dev/null 2>&1
}
calls=0
if [ -z "$tags$cases" ]; then
  run all 1 1 8; calls=1
else
  set -f  # a case's glob goes to the eval as it is
  for t in $tags; do run "tag-$calls" 3 0.50 3 --tag "$t" & calls=$((calls + 1)); done
  for c in $cases; do run "case-$calls" 3 0.50 3 --case "$c" & calls=$((calls + 1)); done
  set +f
  wait
fi
set -- "$tmp"/*.json
[ -f "$1" ] && [ $# -eq "$calls" ] || { echo "an eval call gave no result" >&2; noverdict=1; }
[ -f "$1" ] || exit 3
jq -s -r '[.[].cases[]] | group_by(.name)[] | . as $c | [$c[].arms.with[]] as $r
  | "\($c[0].name) \([$r[] | select(.passed)] | length)/\($r | length) $\([$r[].costUsd // 0] | add // 0 | . * 100 | round / 100)",
    ($r[] | select(.passed | not) | "  slipped: \(.tracePath // "-") \([.graders[]? | select(.passed | not) | .name] | join(","))\(if .error then " (erred)" else "" end)")' "$@"
printf 'total $%s\n' "$(jq -s '[.[].costUsd // 0] | add | . * 100 | round / 100' "$@")"
# A run that passed needs no trace: its sealed temp folder goes.
jq -r '.cases[].arms.with[] | select(.passed) | .tracePath // ""' "$@" | while read -r trace; do
  run=${trace%/out/trace.jsonl}
  case $run in */e-*) [ ! -d "$run" ] || { chmod -R u+rwx "$run" && rm -r "$run"; } ;; esac
done
[ -z "${noverdict:-}" ] || exit 3
[ "$(jq -s '[.[].cases[].arms.with[] | select(.error)] | length' "$@")" -eq 0 ] || exit 3
[ "$(jq -s '[.[].cases[].arms.with[] | select(.passed | not)] | length' "$@")" -eq 0 ] || exit 1
exit 0
