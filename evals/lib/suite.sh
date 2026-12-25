#!/bin/sh
# suite.sh [--old] [--runs <n>] [--tag <skill>]... [--case <case>]...: this repo's eval cases, on the model each case
# names (Sonnet) at medium effort, which a case can't set, with Sonnet judging the replies, since Haiku failed right ones.
# All of them, or those with the tags and those named (a name or a glob; named twice, run twice), once each or <n> times:
# a call a case, 12 runs at a time. --old: on the old text, a worktree of origin/<default> with this branch's evals/
# copied in (old-text.sh), to compare.
# Two limits, whatever hangs or runs long. 10 minutes from the first run's start: what's still going is stopped, and
# killed if it won't stop, since a run's own time limit doesn't cover its checks. $15: nothing more starts. SUITE_SECONDS
# and SUITE_USD: other limits, for the tests.
# Prints `<case> <passed>/<runs> $<cost>` per case, under each case the runs that slipped (trace kept, to find out why;
# a passing run's temp folder goes), with the checks they failed or the cost cap left not judged, and the runs that
# passed but erred, then the total.
# Exit 1: a case fell short. Exit 3: no verdict (no such case, a call gave no result, a run erred, or a limit cut runs
# short, or was told to stop, and stopped its runs first: the cases it left runs out of are named, to run again).
set -u
use="usage: suite.sh [--old] [--runs <n>] [--tag <skill>]... [--case <case>]..."
here=$(cd "$(dirname "$0")/../.." && pwd -P)
. "$here/evals/lib/old-text.sh"
command -v jq >/dev/null || { echo "suite.sh needs jq" >&2; exit 3; }
old= tags= cases= runs=1
while [ $# -gt 0 ]; do
  case $1 in
    --old) old=1; shift ;;
    --tag | --case | --runs) [ -n "${2:-}" ] || { echo "$use" >&2; exit 3; }
      case $1 in --tag) tags="$tags $2" ;; --case) cases="$cases $2" ;; *) runs=$2 ;; esac; shift 2 ;;
    *) echo "$use" >&2; exit 3 ;;
  esac
done
case $runs in 0* | *[!0-9]*) echo "$use" >&2; exit 3 ;; esac
dir=$here
[ -z "$old" ] || dir=$(old_text "$here") || { echo "couldn't make the old text's worktree" >&2; exit 3; }
trust=$(trust_flag "$dir" "$here")
tmp=$(mktemp -d "${TMPDIR:-/tmp}/suite.XXXXXX") || exit 3
trap 'rm -r "$tmp"' EXIT
limit=${SUITE_SECONDS:-600} budget=${SUITE_USD:-15}
grace=10; [ "$limit" -ge "$grace" ] || grace=$limit
# Out of time, or told to stop, by which the runs it started are stopped just the same: left behind, they'd go on spending.
trap ': > "$tmp/stop"' INT TERM HUP
late() { [ -f "$tmp/stop" ] || [ "$(date +%s)" -ge "$end" ]; }
# How many runs of a case go at once, the eval taking 8 at most, and how many cases.
j=$runs; [ "$j" -le 8 ] || j=8
most=$((12 / j))
# run <call> <case>: until it's done or the time limit is up, when <call>.late says so.
run() (
  CLAUDE_CODE_EFFORT_LEVEL=medium claude plugin eval "$dir" --scaffold --allow-tools Bash Write Edit --runs "$runs" \
    -j "$j" --ablation none --judge-model sonnet --max-cost-usd $((runs * 2)) $trust --keep-temp --json "$1.json" \
    --case "$2" >/dev/null 2>&1 &
  eval=$!
  (
    until late; do sleep 1; done
    : > "$1.late"
    kill "$eval"  # it gives the runs it has
    sleep "$grace"
    pkill -KILL -P "$eval"; kill -KILL "$eval"
  ) >/dev/null 2>&1 &
  watch=$!
  wait "$eval" 2>/dev/null
  # Stopped here, never left to notice by itself: later, that id could be anyone's.
  kill "$watch" 2>/dev/null; wait "$watch" 2>/dev/null
  # Ended while it wrote them, it leaves half its results, which would lose everyone's.
  [ ! -f "$1.json" ] || jq -e . "$1.json" >/dev/null 2>&1 || mv "$1.json" "$1.torn"
  : > "$1.done"
)
# named <a tag, or nothing> <a case's name or glob>: the cases that fit, a line each.
named() (
  set +f
  for prompt in "$dir"/evals/*/prompt.md; do
    name=${prompt%/prompt.md} name=${name##*/}
    # shellcheck disable=SC2254 # a glob is meant
    case $name in $2) ;; *) continue ;; esac
    if [ -z "$1" ] || grep -Eq "^tags:.*[[ ,]$1[],]" "$prompt"; then echo "$name"; fi
  done
)
finished() ( set -- "$tmp"/*.done; if [ -f "$1" ]; then echo $#; else echo 0; fi )
broke() (
  set --
  for call in "$tmp"/*.done; do [ ! -f "${call%.done}.json" ] || set -- "$@" "${call%.done}.json"; done
  [ $# -gt 0 ] && jq -es --argjson budget "$budget" '[.[].costUsd // 0] | add >= $budget' "$@" >/dev/null
)
[ -n "$tags$cases" ] || named '' '*' > "$tmp/names"
set -f  # a case's glob is matched in named
for t in $tags; do named "$t" '*' | grep . || { echo "no case has --tag $t" >&2; exit 3; }; done >> "$tmp/names" || exit 3
for c in $cases; do named '' "$c" | grep . || { echo "no case has --case $c" >&2; exit 3; }; done >> "$tmp/names" || exit 3
set +f
# Only now: on a busy machine, listing the cases once took all of a short limit.
end=$(($(date +%s) + limit))
calls=0
while read -r name; do
  call=$tmp/$(printf %03d "$calls")
  echo "$name" > "$call.asked"
  until late || [ $((calls - $(finished))) -lt "$most" ]; do sleep 1; done
  calls=$((calls + 1))
  if late; then : > "$call.late"; : > "$call.done"
  elif broke; then : > "$call.over"; : > "$call.done"
  else run "$call" "$name" </dev/null & fi
done < "$tmp/names"
until wait; do :; done  # told to stop, it's back at once
# left <late | over | torn>: ` --case <case>` for each case the time limit, or the cost cap, left runs out of, or whose
# results were cut short.
left() {
  for asked in "$tmp"/*.asked; do
    call=${asked%.asked} name=$(cat "$asked")
    # Out of time as it wrote: that's what cut it.
    [ "$1" != torn ] || [ ! -f "$call.late" ] || continue
    if [ "$1" != torn ] && [ -f "$call.json" ]; then
      jq -r --arg why "$1" --arg name "$name" --argjson runs "$runs" '
        select(.partial and (.partialReason == "interrupted") == ($why == "late"))
        | [.cases[].arms.with[] | select(.error != "interrupted")
          | select([.graders[]?.explanation // "" | test("cost ceiling")] | any | not)]
        | select(length < $runs) | " --case \($name)"' "$call.json"
    elif [ -f "$call.$1" ]; then echo " --case $name"
    fi
  done | awk '!seen[$0]++' | tr -d '\n'
}
overtime=$(left late) overcost=$(left over) torn=$(left torn)
why="the time limit ($limit s) cut"; [ ! -f "$tmp/stop" ] || why="it was stopped, which cut"
[ -z "$overtime" ] || { echo "no verdict: $why these off, to run again:$overtime" >&2; noverdict=1; }
[ -z "$torn" ] || { echo "no verdict: the results of these were cut short, to run again:$torn" >&2; noverdict=1; }
[ -z "$overcost" ] || { echo "no verdict: the cost cap left out runs of these, to run again:$overcost" >&2; noverdict=1; }
for asked in "$tmp"/*.asked; do
  call=${asked%.asked}
  # With no case in it, though nothing cut it short, the case couldn't be loaded.
  jq -e '.partial or (.cases | length > 0)' "$call.json" >/dev/null 2>&1 || [ -f "$call.late" ] || [ -f "$call.over" ] || [ -f "$call.torn" ] || {
    echo "the eval of $(cat "$asked") gave no result" >&2; noverdict=1; }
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
