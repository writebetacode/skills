#!/bin/sh
# When a standup first listed each link as a reply owed, for daily's standup. One tab-separated line per link: the
# link; the first day (YYYY-MM-DD), the earliest day note (`wbc vault find --type day`) whose ## Standup section has a line
# holding "(<link>)" and "(since ", else "new"; the weekdays after that day through today ("-" for new); and "yes" when
# the latest standup before today has such a line for it, else "no"; and what the standup does with it: "list" under 21
# weekdays (or new), else "name-once" when the latest standup listed it (named once in the reply, then gone), else
# "drop". Only reply-owed lines carry "(since", so a PR's link listed as a review or as one of your PRs never dates a
# new reply. Day notes after today are ignored.
# Exit 2: no vault set, or it can't be reached (`wbc vault find` says why).
# Usage: owed-since.sh [--today YYYY-MM-DD] <link>...
use="usage: owed-since.sh [--today YYYY-MM-DD] <link>..."
today=$(date +%F)
if [ "$1" = --today ]; then
  [ -n "$2" ] || { echo "$use" >&2; exit 1; }
  today=$2; shift 2
fi
[ $# -gt 0 ] || { echo "$use" >&2; exit 1; }
case $today in [0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]) ;; *) echo "$use" >&2; exit 1 ;; esac

notes=$("$(dirname "$0")/../../bin/wbc" vault find --type day) || exit 2
tab=$(printf '\t')

# Days since 1970-01-01, from YYYY-MM-DD, with BSD or GNU date.
epoch_day() {
  s=$(date -j -u -f %Y-%m-%d "$1" +%s 2>/dev/null || date -u -d "$1" +%s) || return 1
  echo $(( s / 86400 ))
}

# "<day>\t<line>" for each reply-owed line in each day note's Standup section, by day; and the days with a standup.
lines= days=
while IFS="$tab" read -r d f; do
  [ -n "$d" ] || continue
  [ "$(echo "$d" | tr -d -)" -le "$(echo "$today" | tr -d -)" ] || continue
  out=$(awk -v d="$d" '/^## / { s = ($0 == "## Standup"); next } s && NF { any = 1 }
    s && /\(since / { print d "\t" $0 } END { if (any) print d }' "$f")
  [ -n "$out" ] || continue
  days="$days$d
"
  lines="$lines$out
"
done <<EOF
$(printf '%s\n' "$notes" | cut -f1 | awk -F/ '{ d = $NF; sub(/\.md$/, "", d)
  if (d ~ /^[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]$/) print d "\t" $0 }' | sort)
EOF
last=$(printf '%s' "$days" | awk -v t="$today" '$0 < t { l = $0 } END { print l }')
now=$(epoch_day "$today") || { echo "can't read the date $today" >&2; exit 1; }

for link in "$@"; do
  held=$(printf '%s' "$lines" | grep -F "($link)" | grep -F '(since ')
  first=$(printf '%s\n' "$held" | awk -F '\t' 'NF > 1 { print $1; exit }')
  if [ -z "$first" ]; then
    printf '%s\tnew\t-\tno\tlist\n' "$link"
    continue
  fi
  from=$(epoch_day "$first") || { echo "can't read the date $first" >&2; exit 1; }
  n=0 i=$(( from + 1 ))
  while [ "$i" -le "$now" ]; do
    w=$(( (i + 4) % 7 ))  # 1970-01-01 was a Thursday: 0 is Sunday, 6 Saturday
    [ "$w" -ge 1 ] && [ "$w" -le 5 ] && n=$(( n + 1 ))
    i=$(( i + 1 ))
  done
  listed=no
  [ -n "$last" ] && printf '%s\n' "$held" | cut -f1 | grep -qxF "$last" && listed=yes
  if [ "$n" -lt 21 ]; then verdict=list; elif [ "$listed" = yes ]; then verdict=name-once; else verdict=drop; fi
  printf '%s\t%s\t%s\t%s\t%s\n' "$link" "$first" "$n" "$listed" "$verdict"
done
exit 0
