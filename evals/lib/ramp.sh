#!/bin/sh
# ramp.sh <case> [<plugin dir> | --old] [--opus]: how far up the models an eval case holds, for a case whose slipped
# traces show the model misreading a clear instruction (evals/AGENTS.md: most slips are the skill or the check, and the
# trace says which, for free). The suite runs every case on Haiku, and passing there is the goal; a case that slips there is
# run 3 times on Sonnet, and with --opus then on Opus, stopping at the first model that passes all 3. Opus only when
# asked: it costs a dollar or more a case, and Sonnet held no better than Haiku on the cases that slipped. Holding
# higher up says the skill works on the models above and tightening it for Haiku is a choice; slipping on the top
# model too says the skill or the case needs work now. Run it on the old text (--old: a worktree of origin/<default>
# with this branch's evals/ copied in, from old-text.sh, so both run the same cases) and the new to tell a regression
# from a case that was already slipping.
# Prints a line per model (`haiku 2/3 $0.03`), each run that slipped under it with its trace (kept, to find out why)
# and the checks it failed, then one of `holds on haiku`, `holds on sonnet`, `holds on opus only` or
# `fails on <top model> too: needs work`.
# Exit 0: holds on Haiku. 1: holds only on a bigger model. 2: fails on the top model too. 3: no verdict (no such case,
# a run erred or hit its cost cap). Caps: $0.50 for Haiku's 3 runs, $2.50 for Sonnet's, $4 for Opus's; the bigger
# models run one at a time, since a cap is checked only between runs.
set -u
use="usage: ramp.sh <case> [<plugin dir> | --old] [--opus]"
case=${1:?$use}
shift
opus= where=
for a in "$@"; do
  case $a in --opus) opus=1 ;; *) [ -z "$where" ] || { echo "$use" >&2; exit 3; }; where=$a ;; esac
done
here=$(cd "$(dirname "$0")/../.." && pwd -P)
. "$here/evals/lib/old-text.sh"
if [ "$where" = --old ]; then
  dir=$(old_text "$here") || { echo "couldn't make the old text's worktree" >&2; exit 3; }
else
  dir=$(cd "${where:-$here}" 2>/dev/null && pwd -P) || { echo "no folder $where" >&2; exit 3; }
fi
[ -f "$dir/evals/$case/case.yaml" ] || { echo "no case $case in $dir/evals" >&2; exit 3; }
command -v jq >/dev/null || { echo "ramp.sh needs jq" >&2; exit 3; }

# A worktree of this repo (the old text, say) is this repo's own code, so it's trusted as this checkout is.
trust=$(trust_flag "$dir" "$here")

tmp=$(mktemp -d "${TMPDIR:-/tmp}/ramp.XXXXXX") || exit 3
trap 'rm -r "$tmp"' EXIT
out=$tmp/result.json  # the eval wants a .json name
top=sonnet
set -- "haiku 0.50 3" "sonnet 2.50 1"
[ -z "$opus" ] || { set -- "$@" "opus 4 1"; top=opus; }
for rung in "$@"; do
  set -- $rung
  rm -f "$out"
  claude plugin eval "$dir" --scaffold --allow-tools Bash Write Edit --runs 3 -j "$3" --ablation none \
    --case "$case" --model "$1" --max-cost-usd "$2" $trust --keep-temp --json "$out" >/dev/null 2>&1
  line=$(jq -r --arg c "$case" '[.cases[] | select(.name == $c) | .arms.with[]] as $r
    | "\([$r[] | select(.passed)] | length) \($r | length) \([$r[] | select(.error)] | length) \(.costUsd // 0)"' \
    "$out" 2>/dev/null) || line=
  [ -n "$line" ] || { echo "$1: no result" >&2; exit 3; }
  set -- "$1" $line
  printf '%s %s/%s $%.2f\n' "$1" "$2" "$3" "$5"
  # A run that passed needs no trace: its sealed temp folder goes. One that slipped keeps it, named.
  jq -r '.cases[].arms.with[] | "\(.passed) \(.tracePath // "") \([.graders[]? | select(.passed | not) | .name] | join(","))"' \
    "$out" | while read -r ok trace failed; do
    run=${trace%/out/trace.jsonl}
    case $run in */e-*) ;; *) continue ;; esac
    if [ "$ok" = true ]; then chmod -R u+rwx "$run" && rm -r "$run"; else echo "  slipped: $trace ${failed:-}"; fi
  done
  [ "$3" -eq 3 ] && [ "$4" -eq 0 ] || { echo "$1: a run erred or hit the cost cap, so no verdict" >&2; exit 3; }
  if [ "$2" -eq 3 ]; then
    case $1 in
      haiku) echo "holds on haiku"; exit 0 ;;
      sonnet) echo "holds on sonnet"; exit 1 ;;
      opus) echo "holds on opus only"; exit 1 ;;
    esac
  fi
done
echo "fails on $top too: needs work"
exit 2
