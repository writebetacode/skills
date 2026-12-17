#!/bin/sh
# Writes a release's CHANGELOG.md section from next-version.sh's commits, so every subject goes in word for word and
# every link is right; the theme is the only line that isn't the commits'. The section goes above the newest one (no
# CHANGELOG.md: a new one under `# Changelog`):
#
#   ## <version> — <today, YYYY-MM-DD>
#
#   **<theme>**
#   [<last tag>...v<version>](<repo URL>/compare/<last tag>...v<version>)   (no last tag: [v<version>](<repo URL>/commits/v<version>))
#
#   ### Breaking | ### Features | ### Fixes | ### Other   (in that order, empty ones left out)
#
#   - <subject> ([<short hash>](<repo URL>/commit/<full hash>))
#
# Prints the path it wrote. Exit 1, saying why: the changelog already has a section for the version, or the theme is
# empty, runs over 8 words or holds a newline. Exit 3: as next-version.sh's (nothing to release). Exit 2: anything else.
# Usage: changelog.sh <version> <theme>
version=${1:?usage: changelog.sh <version> <theme>}
theme=${2:-}
version=${version#v}
file=CHANGELOG.md
nl='
'
case $theme in *"$nl"*) echo "the theme is one line: got a newline in it" >&2; exit 1 ;; esac
words=$(printf '%s\n' "$theme" | wc -w | tr -d ' ')
[ "$words" -gt 0 ] || { echo "the theme is empty" >&2; exit 1; }
[ "$words" -le 8 ] || { echo "the theme runs $words words: 8 at most" >&2; exit 1; }
if [ -f "$file" ] && grep -qE "^## $(printf '%s' "$version" | sed 's/\./\\./g')( |$)" "$file"; then
  echo "$file already has a section for $version" >&2; exit 1
fi

out=$("$(dirname "$0")/next-version.sh" "$version") || exit $?
url=$(gh repo view --json url --jq .url) && [ -n "$url" ] || { echo "couldn't read the repo's URL from gh" >&2; exit 2; }
last=$(printf '%s\n' "$out" | sed -n '1s/ .*//p')

tmp=$(mktemp "${TMPDIR:-/tmp}/changelog.XXXXXX") || exit 2
trap 'rm -f "$tmp" "$tmp.new"' EXIT
{
  printf '## %s — %s\n\n**%s**\n' "$version" "$(date +%F)" "$theme"
  if [ "$last" = none ]; then printf '[v%s](%s/commits/v%s)\n' "$version" "$url" "$version"
  else printf '[%s...v%s](%s/compare/%s...v%s)\n' "$last" "$version" "$url" "$last" "$version"
  fi
  for group in Breaking Features Fixes Other; do
    lines=$(printf '%s\n' "$out" | sed 1d | awk -F '\t' -v g="$group" '$1 == g')
    [ -n "$lines" ] || continue
    printf '\n### %s\n\n' "$group"
    printf '%s\n' "$lines" | while IFS="$(printf '\t')" read -r _ hash subject; do
      short=$(git rev-parse --short=7 "$hash") || exit 2
      printf -- '- %s ([%s](%s/commit/%s))\n' "$subject" "$short" "$url" "$hash"
    done || exit 2
  done
} > "$tmp" || exit 2

if [ -f "$file" ]; then
  # Above the first `## ` heading; none yet → after what's there.
  awk -v sec="$tmp" '
    !done && /^## / { while ((getline l < sec) > 0) print l; print ""; done = 1 }
    { print }
    END { if (!done) { print ""; while ((getline l < sec) > 0) print l } }
  ' "$file" > "$tmp.new" || exit 2
else
  { printf '# Changelog\n\n'; cat "$tmp"; } > "$tmp.new" || exit 2
fi
mv "$tmp.new" "$file" || exit 2
echo "$file"
