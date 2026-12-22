#!/bin/sh
# Prints the last day worked before today (or --today's day), 1 to 7 days back: "<day> eod <note>" when that day's
# note has an EOD written, else "<day> sessions" when sessions.sh --any finds a session or commit that day. Day notes
# are found by `wbc vault find`, so past-years/ counts; with no vault, sessions alone decide.
# Exit 1: no day worked within a week. Exit 2: the sessions couldn't be read, said on stderr.
# Usage: last-day.sh [--today YYYY-MM-DD]
dir=$(dirname "$0")
today=$(date +%Y-%m-%d)
if [ "$1" = --today ]; then
  [ -n "$2" ] || { echo "usage: last-day.sh [--today YYYY-MM-DD]" >&2; exit 1; }
  today=$2
fi
# BSD date, else GNU date.
back() { date -j -v-"$2"d -f %Y-%m-%d "$1" +%Y-%m-%d 2>/dev/null || date -d "$1 -$2 days" +%Y-%m-%d; }
n=1
while [ "$n" -le 7 ]; do
  d=$(back "$today" "$n") || { echo "can't work out the day $n before $today" >&2; exit 2; }
  note=$("$dir/../../bin/wbc" vault find --type day "$d" 2>/dev/null |
    awk -F '\t' -v want="$d.md" '{ b = $1; sub(/.*\//, "", b) } b == want { print $1; exit }')
  if [ -n "$note" ] && awk '/^## EOD[ \t]*$/ { on = 1; next } on && /^## / { exit } on && NF { found = 1; exit }
      END { exit !found }' "$note"; then
    echo "$d eod $note"; exit 0
  fi
  "$dir/sessions.sh" --any "$d"
  case $? in
    0) echo "$d sessions"; exit 0 ;;
    3) ;;
    *) exit 2 ;;
  esac
  n=$((n + 1))
done
exit 1
