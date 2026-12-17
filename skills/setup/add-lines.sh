#!/bin/sh
# Adds each line read from stdin that "## <heading>" in <file> doesn't already hold, word for word, at the end of that
# section, in the order given; a missing heading goes at the end of the file, and a missing file is made (a
# CLAUDE.local.md beside an AGENTS.md and no CLAUDE.md starting `@AGENTS.md`, else Claude Code stops reading AGENTS.md).
# Never rewords, reorders or removes a line already there; the file keeps its mode, and a symlink is written through.
# Prints each line it added.
# Usage: add-lines.sh <file> <heading> < lines
file=$1 heading=$2
[ -n "$file" ] && [ -n "$heading" ] || { echo "usage: add-lines.sh <file> <heading> < lines" >&2; exit 1; }
if [ ! -e "$file" ]; then
  d=$(dirname "$file")
  if [ "$(basename "$file")" = CLAUDE.local.md ] && [ -f "$d/AGENTS.md" ] && [ ! -e "$d/CLAUDE.md" ]; then
    echo '@AGENTS.md' > "$file"
  else
    : > "$file"
  fi || exit 1
fi
new=$(mktemp "${TMPDIR:-/tmp}/wbc.XXXXXX") && out=$(mktemp "${TMPDIR:-/tmp}/wbc.XXXXXX") || exit 1
cat > "$new"
HEADING=$heading NEW=$new ADDED=$out.added awk '
  { line[NR] = $0 }
  END {
    h = "## " ENVIRON["HEADING"]
    for (s = 1; s <= NR; s++) if (line[s] == h) break
    e = NR + 1
    if (s <= NR) for (e = s + 1; e <= NR; e++) if (line[e] ~ /^##? /) break
    for (i = s + 1; i < e; i++) have[line[i]] = 1
    while ((getline l < ENVIRON["NEW"]) > 0) if (l ~ /[^ \t]/ && !(l in have)) { have[l] = 1; add[++n] = l; print l > ENVIRON["ADDED"] }
    if (s > NR) {
      for (k = 1; k <= NR; k++) print line[k]
      if (!n) exit
      if (NR && line[NR] !~ /^[ \t]*$/) print ""
      print h; print ""; for (k = 1; k <= n; k++) print add[k]
      exit
    }
    for (last = e - 1; last > s && line[last] ~ /^[ \t]*$/; last--) ;
    for (k = 1; k <= last; k++) print line[k]
    if (n && last == s) print ""
    for (k = 1; k <= n; k++) print add[k]
    if (n && last == e - 1 && e <= NR) print ""
    for (k = last + 1; k <= NR; k++) print line[k]
  }' "$file" > "$out" || { rm -f "$new" "$out" "$out.added"; exit 1; }
if [ -s "$out.added" ]; then
  cat "$out" > "$file" || { rm -f "$new" "$out" "$out.added"; exit 1; }
  cat "$out.added"
fi
rm -f "$new" "$out" "$out.added"
