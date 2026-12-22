#!/bin/sh
# suite.sh [--old] [--tag <skill>]... [--case <case>]...: this repo's eval cases on the model each case names
# (Haiku). No tag or case: the whole suite, one run each, 8 at a time, capped at $1. Else those cases, 3 runs each:
# each tag's in a call of its own, and each case's (a name or a glob, since the eval takes one --case a call), each
# call capped at $0.50. --old: on the old text, a worktree of origin/<default> with this branch's evals/ copied in
# (old-text.sh, as ramp.sh --old), to compare.
# Prints `<case> <passed>/<runs> $<cost>` per case, under each case the runs that slipped (trace kept, to find out why;
# a passing run's temp folder goes), with the checks they failed or the cost cap left not judged, and the runs that
# passed but erred, then the total.
# Exit 1: a case fell short. Exit 3: no verdict (a call gave no result, a run erred, or the cost cap cut a call short:
# the cases it left runs out of are named, to run again).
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
# asked <result name> <runs> <a tag, or nothing> <a case's name or glob>: keeps which cases a call runs, a line each
# after how many runs, to tell what the cap left out.
asked() (
  set +f
  echo "$2" > "$tmp/$1.asked"
  for prompt in "$dir"/evals/*/prompt.md; do
    name=$(basename "$(dirname "$prompt")")
    # shellcheck disable=SC2254 # a glob is meant
    case $name in $4) ;; *) continue ;; esac
    if [ -z "$3" ] || grep -Eq "^tags:.*[[ ,]$3[],]" "$prompt"; then echo "$name"; fi
  done >> "$tmp/$1.asked"
)
calls=0
if [ -z "$tags$cases" ]; then
  asked all 1 '' '*'; run all 1 1 8; calls=1
else
  set -f  # a case's glob goes to the eval as it is
  for t in $tags; do n=tag-$calls; asked "$n" 3 "$t" '*'; run "$n" 3 0.50 3 --tag "$t" & calls=$((calls + 1)); done
  for c in $cases; do n=case-$calls; asked "$n" 3 '' "$c"; run "$n" 3 0.50 3 --case "$c" & calls=$((calls + 1)); done
  set +f
  wait
fi
set -- "$tmp"/*.json
[ -f "$1" ] && [ $# -eq "$calls" ] || { echo "an eval call gave no result" >&2; noverdict=1; }
[ -f "$1" ] || exit 3
jq -s -r '[.[].cases[]] | group_by(.name)[] | . as $c | [$c[].arms.with[]] as $r
  | "\($c[0].name) \([$r[] | select(.passed)] | length)/\($r | length) $\([$r[].costUsd // 0] | add // 0 | . * 100 | round / 100)",
    ($r[] | select(.passed | not) | "  slipped: \(.tracePath // "-") \([.graders[]? | select(.passed | not) | .name + (if .explanation // "" | test("cost ceiling") then " (not judged)" else "" end)] | join(","))\(if .error then " (erred)" else "" end)"),
    ($r[] | select(.passed and .error) | "  erred: \(.tracePath // "-") \(.error)")' "$@"
printf 'total $%s\n' "$(jq -s '[.[].costUsd // 0] | add | . * 100 | round / 100' "$@")"
left=$(for f in "$@"; do
  jq -r --rawfile asked "${f%.json}.asked" 'select(.partial) | .cases as $had | ($asked | split("\n")) as [$runs, $_]
    | $asked | split("\n")[1:-1][] | . as $name
    | [$had[] | select(.name == $name) | .arms.with[] | select([.graders[]?.explanation // "" | test("cost ceiling")] | any | not)]
    | select(length < ($runs | tonumber)) | " --case \($name)"' "$f"
done | tr -d '\n')
[ -z "$left" ] || { echo "no verdict: the cost cap left out runs of these, to run again:$left" >&2; noverdict=1; }
# A run that passed with no error needs no trace: its sealed temp folder goes.
jq -r '.cases[].arms.with[] | select(.passed and (.error | not)) | .tracePath // ""' "$@" | while read -r trace; do
  run=${trace%/out/trace.jsonl}
  case $run in */e-*) [ ! -d "$run" ] || { chmod -R u+rwx "$run" && rm -r "$run"; } ;; esac
done
[ -z "${noverdict:-}" ] || exit 3
[ "$(jq -s '[.[].cases[].arms.with[] | select(.error)] | length' "$@")" -eq 0 ] || exit 3
[ "$(jq -s '[.[].cases[].arms.with[] | select(.passed | not)] | length' "$@")" -eq 0 ] || exit 1
exit 0
