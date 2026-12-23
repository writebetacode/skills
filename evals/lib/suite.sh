#!/bin/sh
# suite.sh [--old] [--tag <skill>]... [--case <case>]...: this repo's eval cases on the model each case names
# (Haiku). No tag or case: the whole suite, one run each, 8 at a time, capped at $1. Else the cases with those tags and
# those named (a name or a glob; named twice, run twice), 3 runs each: a call a case, capped at $0.50, 6 calls at a
# time. --old: on the old text, a worktree of origin/<default> with this branch's evals/ copied in (old-text.sh, as
# ramp.sh --old), to compare.
# Done in 10 minutes, whatever hangs: what's still going then is stopped, and killed if it won't stop, since a run's own
# time limit doesn't cover its checks. SUITE_SECONDS: another limit, for the tests.
# Prints `<case> <passed>/<runs> $<cost>` per case, under each case the runs that slipped (trace kept, to find out why;
# a passing run's temp folder goes), with the checks they failed or the cost cap left not judged, and the runs that
# passed but erred, then the total.
# Exit 1: a case fell short. Exit 3: no verdict (no such case, a call gave no result, a run erred, or a limit cut runs
# short: the cases the cost cap or the time limit left runs out of are named, to run again).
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
limit=${SUITE_SECONDS:-600}
grace=10; [ "$limit" -ge "$grace" ] || grace=$limit
end=$(($(date +%s) + limit))
late() { [ "$(date +%s)" -ge "$end" ]; }
# run <result name> <runs> <cap> <at a time> <eval args>...: until it's done or the time limit is up, when <name>.late
# says so.
run() (
  n=$1 runs=$2 cap=$3 j=$4; shift 4
  claude plugin eval "$dir" --scaffold --allow-tools Bash Write Edit --runs "$runs" -j "$j" --ablation none \
    --max-cost-usd "$cap" $trust --keep-temp --json "$tmp/$n.json" "$@" >/dev/null 2>&1 &
  eval=$!
  while [ ! -f "$tmp/$n.done" ]; do
    late || { sleep 1; continue; }
    : > "$tmp/$n.late"
    kill "$eval"  # it gives the runs it has
    sleep "$grace"
    [ -f "$tmp/$n.done" ] || { pkill -KILL -P "$eval"; kill -KILL "$eval"; }
    break
  done >/dev/null 2>&1 &
  wait "$eval" 2>/dev/null
  : > "$tmp/$n.done"
)
# named <a tag, or nothing> <a case's name or glob>: the cases that fit, a line each.
named() (
  set +f
  for prompt in "$dir"/evals/*/prompt.md; do
    name=$(basename "$(dirname "$prompt")")
    # shellcheck disable=SC2254 # a glob is meant
    case $name in $2) ;; *) continue ;; esac
    if [ -z "$1" ] || grep -Eq "^tags:.*[[ ,]$1[],]" "$prompt"; then echo "$name"; fi
  done
)
finished() ( set -- "$tmp"/*.done; if [ -f "$1" ]; then echo $#; else echo 0; fi )
# <name>.asked: how many runs a call is for, then its cases, a line each, to tell what a limit left out.
calls=0
if [ -z "$tags$cases" ]; then
  { echo 1; named '' '*'; } > "$tmp/all.asked"
  run all 1 1 8; calls=1
else
  set -f  # a case's glob is matched in named
  for t in $tags; do named "$t" '*' | grep . || { echo "no case has --tag $t" >&2; exit 3; }; done > "$tmp/names" || exit 3
  for c in $cases; do named '' "$c" | grep . || { echo "no case has --case $c" >&2; exit 3; }; done >> "$tmp/names" || exit 3
  set +f
  while read -r name; do
    n=case-$calls
    printf '3\n%s\n' "$name" > "$tmp/$n.asked"
    while [ $((calls - $(finished))) -ge 6 ]; do sleep 1; done
    calls=$((calls + 1))
    if late; then : > "$tmp/$n.late"; : > "$tmp/$n.done"; else run "$n" 3 0.50 3 --case "$name" </dev/null & fi
  done < "$tmp/names"
  wait
fi
# left <cost_ceiling | interrupted>: ` --case <case>` for each case that limit left runs out of.
left() {
  for asked in "$tmp"/*.asked; do
    call=${asked%.asked}
    if [ -f "$call.json" ]; then
      jq -r --arg why "$1" --rawfile asked "$asked" 'select(.partial and .partialReason == $why) | .cases as $had
        | ($asked | split("\n")) as [$runs, $_] | $asked | split("\n")[1:-1][] | . as $name
        | [$had[] | select(.name == $name) | .arms.with[] | select(.error != "interrupted")
          | select([.graders[]?.explanation // "" | test("cost ceiling")] | any | not)]
        | select(length < ($runs | tonumber)) | " --case \($name)"' "$call.json"
    elif [ "$1" = interrupted ] && [ -f "$call.late" ]; then sed '1d; s/^/ --case /' "$asked"
    fi
  done | awk '!seen[$0]++' | tr -d '\n'
}
overtime=$(left interrupted) overcost=$(left cost_ceiling)
[ -z "$overtime" ] || { echo "no verdict: the time limit ($limit s) cut these off, to run again:$overtime" >&2; noverdict=1; }
[ -z "$overcost" ] || { echo "no verdict: the cost cap left out runs of these, to run again:$overcost" >&2; noverdict=1; }
for asked in "$tmp"/*.asked; do
  call=${asked%.asked}
  [ -f "$call.json" ] || [ -f "$call.late" ] || { echo "an eval call gave no result" >&2; noverdict=1; }
done
set -- "$tmp"/*.json
[ -f "$1" ] || exit 3
jq -s -r '[.[].cases[]] | group_by(.name)[] | . as $c | [$c[].arms.with[] | select(.error != "interrupted")] as $r
  | select($r | length > 0)
  | "\($c[0].name) \([$r[] | select(.passed)] | length)/\($r | length) $\([$r[].costUsd // 0] | add // 0 | . * 100 | round / 100)",
    ($r[] | select(.passed | not) | "  slipped: \(.tracePath // "-") \([.graders[]? | select(.passed | not) | .name + (if .explanation // "" | test("cost ceiling") then " (not judged)" else "" end)] | join(","))\(if .error then " (erred)" else "" end)"),
    ($r[] | select(.passed and .error) | "  erred: \(.tracePath // "-") \(.error)")' "$@"
printf 'total $%s\n' "$(jq -s '[.[].costUsd // 0] | add | . * 100 | round / 100' "$@")"
# A run that passed with no error needs no trace: its sealed temp folder goes.
jq -r '.cases[].arms.with[] | select(.passed and (.error | not)) | .tracePath // ""' "$@" | while read -r trace; do
  run=${trace%/out/trace.jsonl}
  case $run in */e-*) [ ! -d "$run" ] || { chmod -R u+rwx "$run" && rm -r "$run"; } ;; esac
done
[ -z "${noverdict:-}" ] || exit 3
[ "$(jq -s '[.[].cases[].arms.with[] | select(.error)] | length' "$@")" -eq 0 ] || exit 3
[ "$(jq -s '[.[].cases[].arms.with[] | select(.passed | not)] | length' "$@")" -eq 0 ] || exit 1
exit 0
