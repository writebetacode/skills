#!/bin/sh
# The release notes for a version: its CHANGELOG.md section (from `## <version>` to the next `## ` heading), minus the
# heading and the blank lines around it, printed as they are.
# Exit 1, saying why: no CHANGELOG.md, no section for that version, or a section with nothing in it, so a release never
# goes out with empty notes.
# Usage: notes.sh <version> [<changelog>]   (version with or without its leading v; changelog default ./CHANGELOG.md)
version=${1:?usage: notes.sh <version> [<changelog>]}
version=${version#v}
file=${2:-CHANGELOG.md}
[ -f "$file" ] || { echo "no $file here" >&2; exit 1; }
notes=$(awk -v v="$version" '
  /^## / { if (inside) exit; split($0, w, " "); if (w[2] == v) { inside = 1; next } }
  inside { print }
' "$file")
# Leading blank lines go here; $(…) already dropped the trailing ones.
notes=$(printf '%s\n' "$notes" | awk 'NF { seen = 1 } seen')
[ -n "$notes" ] || { echo "no notes for $version in $file: its section is missing or empty" >&2; exit 1; }
printf '%s\n' "$notes"
