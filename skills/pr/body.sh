#!/bin/sh
# A PR's new description: its current one, read on stdin, with what's between `<!-- pr-body:start -->` and
# `<!-- pr-body:end -->` replaced by <section file> (its own marker lines, if any, dropped), every other byte kept,
# since teammates and bots may have written around it. No markers: the section, wrapped in them, goes on top, then a
# blank line and the rest. A marker line ending in a carriage return (a description saved with Windows line endings)
# is still a marker.
# Prints the new description. Exit 1, changing nothing: one marker without the other, either one twice, or the end
# before the start. Exit 2: no such section file.
# Usage: body.sh <section file> < <current description>
section=${1:?usage: body.sh <section file> < <current description>}
[ -f "$section" ] || { echo "no such file: $section" >&2; exit 2; }
start='<!-- pr-body:start -->' end='<!-- pr-body:end -->' cr=$(printf '\r')
cur=$(mktemp "${TMPDIR:-/tmp}/pr-body.XXXXXX") && sec=$(mktemp "${TMPDIR:-/tmp}/pr-body.XXXXXX") || exit 2
trap 'rm -f "$cur" "$sec"' EXIT
cat > "$cur"
# The body file is written wrapped in the markers already; they'd nest.
grep -vxF -e "$start" -e "$end" "$section" > "$sec"
s=$(grep -cxF -e "$start" -e "$start$cr" "$cur") e=$(grep -cxF -e "$end" -e "$end$cr" "$cur")
if [ "$s" -eq 0 ] && [ "$e" -eq 0 ]; then
  printf '%s\n' "$start"; cat "$sec"; printf '%s\n' "$end"
  [ -s "$cur" ] && { printf '\n'; cat "$cur"; }
  exit 0
fi
[ "$s" -eq 1 ] && [ "$e" -eq 1 ] || { echo "the description's pr-body markers are broken ($s start, $e end): fix them by hand" >&2; exit 1; }
awk -v start="$start" -v end="$end" -v sec="$sec" '
  { m = $0; sub(/\r$/, "", m) }
  m == start { if (seen_end) bad = 1; print; while ((getline l < sec) > 0) print l; inside = 1; next }
  m == end { seen_end = 1; inside = 0; print; next }
  !inside { print }
  END { exit bad }
' "$cur" > "$cur.new" || { echo "the description's pr-body end marker comes before its start: fix them by hand" >&2; rm -f "$cur.new"; exit 1; }
cat "$cur.new"; rm -f "$cur.new"
