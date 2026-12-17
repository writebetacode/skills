#!/bin/sh
# Sets a release's version in every tracked manifest that holds the project's version, hidden folders included, and in
# the lockfile entries that mirror it, so no version file is missed or edited by hand:
#   package.json        through `npm version <version> --no-git-tag-version`, which updates package-lock.json too
#   plugin.json, composer.json, deno.json, jsr.json   their top-level "version"
#   marketplace.json    the "version" of each plugin entry whose source is this repo ("./"), the file rewritten by jq
#                       at its own indent; another plugin's entry is left as it is
#   pyproject.toml      `version = "…"` under [project] or [tool.poetry]
#   Cargo.toml          `version = "…"` under [package], and its own [[package]] entry in Cargo.lock beside it
# Each manifest must hold the last release's version (no last tag: any version, a first release). Prints each file it
# changed, then `check: <file>:<line>: <text>` for each other tracked line holding the old version (lockfiles and
# CHANGELOG.md aside), for the caller to judge. No manifest → prints nothing.
# Exit 1, writing nothing: a manifest holds a version other than the last release's, named. Exit 2: anything else.
# Usage: set-version.sh <last tag | none> <version>
last=${1:?usage: set-version.sh <last tag | none> <version>}
version=${2:?usage: set-version.sh <last tag | none> <version>}
version=${version#v}
case $last in none) old= ;; *) old=${last#v} ;; esac
top=$(git rev-parse --show-toplevel 2>/dev/null) || { echo "not in a git repo" >&2; exit 2; }
cd "$top" || exit 2
command -v jq >/dev/null 2>&1 || { echo "set-version.sh needs jq" >&2; exit 2; }

# toml_version <file> <sections…>: the version under the first of those sections that has one.
toml_version() {
  f=$1; shift
  awk -v want=" $* " '
    /^[ \t]*\[/ { s = $0; gsub(/^[ \t]*\[+|\]+[ \t]*(#.*)?$/, "", s); inside = index(want, " " s " ") > 0; next }
    inside && /^[ \t]*version[ \t]*=[ \t]*"/ { v = $0; sub(/^[^"]*"/, "", v); sub(/".*/, "", v); print v; exit }
  ' "$f"
}
# toml_set <file> <old> <new> <sections…>: that line, set to the new version, in place.
toml_set() {
  f=$1 o=$2 n=$3; shift 3
  awk -v want=" $* " -v o="$o" -v n="$n" '
    /^[ \t]*\[/ { s = $0; gsub(/^[ \t]*\[+|\]+[ \t]*(#.*)?$/, "", s); inside = index(want, " " s " ") > 0 }
    inside && !done && /^[ \t]*version[ \t]*=[ \t]*"/ && index($0, "\"" o "\"") { sub("\"" o "\"", "\"" n "\""); done = 1 }
    { print }
  ' "$f" > "$f.set-version" && mv "$f.set-version" "$f"
}

# A marketplace's entries for this repo's own plugin, as a jq path.
mine='.plugins[]? | select((.source == "./" or .source == ".") and (.version | type) == "string")'
# First pass: every manifest and the version it holds; one off the last release's stops it all before any write.
list=$(mktemp "${TMPDIR:-/tmp}/set-version.XXXXXX") || exit 2
trap 'rm -f "$list"' EXIT
git ls-files -z | tr '\0' '\n' | while IFS= read -r f; do
  case ${f##*/} in
    package.json | plugin.json | composer.json | deno.json | jsr.json)
      v=$(jq -r 'if (.version | type) == "string" then .version else empty end' "$f" 2>/dev/null) && [ -n "$v" ] &&
        printf '%s\t%s\n' "$f" "$v" ;;
    marketplace.json)
      v=$(jq -r "[$mine | .version] | first // empty" "$f" 2>/dev/null) && [ -n "$v" ] && printf '%s\t%s\n' "$f" "$v" ;;
    pyproject.toml) v=$(toml_version "$f" project tool.poetry) && [ -n "$v" ] && printf '%s\t%s\n' "$f" "$v" ;;
    Cargo.toml) v=$(toml_version "$f" package) && [ -n "$v" ] && printf '%s\t%s\n' "$f" "$v" ;;
  esac
done > "$list"
if [ -n "$old" ]; then
  off=$(awk -F '\t' -v o="$old" '$2 != o { print "  " $1 " holds " $2 }' "$list")
  [ -z "$off" ] || { printf 'not the last release'"'"'s version (%s), so nothing was set:\n%s\n' "$old" "$off" >&2; exit 1; }
fi

changed=
while IFS="$(printf '\t')" read -r f v; do
  [ -n "$f" ] || continue
  case ${f##*/} in
    package.json)
      command -v npm >/dev/null 2>&1 || { echo "$f needs npm to set its version" >&2; exit 2; }
      (cd "$(dirname "$f")" && npm version "$version" --no-git-tag-version --allow-same-version >/dev/null) ||
        { echo "npm version failed in $(dirname "$f")" >&2; exit 2; }
      printf '%s\n' "$f"
      lock=$(dirname "$f")/package-lock.json
      [ -f "$lock" ] && printf '%s\n' "${lock#./}" ;;
    marketplace.json)
      ind=$(awk 'NR > 1 && /^ +[^ ]/ { match($0, /^ +/); print RLENGTH; exit }' "$f")
      jq --indent "${ind:-2}" --arg n "$version" "($mine | .version) = \$n" "$f" > "$f.set-version" &&
        mv "$f.set-version" "$f" || exit 2
      printf '%s\n' "$f" ;;
    pyproject.toml) toml_set "$f" "$v" "$version" project tool.poetry || exit 2; printf '%s\n' "$f" ;;
    Cargo.toml)
      toml_set "$f" "$v" "$version" package || exit 2; printf '%s\n' "$f"
      lock=$(dirname "$f")/Cargo.lock
      name=$(awk '/^[ \t]*\[/ { inside = ($0 ~ /^[ \t]*\[package\]/) } inside && /^[ \t]*name[ \t]*=/ { sub(/^[^"]*"/, ""); sub(/".*/, ""); print; exit }' "$f")
      if [ -f "$lock" ] && [ -n "$name" ]; then
        awk -v name="$name" -v o="$v" -v n="$version" '
          /^\[\[package\]\]/ { mine = 0 }
          /^name = "/ { mine = ($0 == "name = \"" name "\"") }
          mine && $0 == "version = \"" o "\"" { $0 = "version = \"" n "\""; hit = 1 }
          { print }
          END { exit !hit }
        ' "$lock" > "$lock.set-version" && mv "$lock.set-version" "$lock" && printf '%s\n' "${lock#./}"
        rm -f "$lock.set-version"
      fi ;;
    *)
      # A top-level "version": its first line holding the old value, which is the top level's in these manifests.
      awk -v o="$v" -v n="$version" '
        !done && index($0, "\"version\"") && index($0, "\"" o "\"") { sub("\"" o "\"", "\"" n "\""); done = 1 }
        { print }
      ' "$f" > "$f.set-version" && mv "$f.set-version" "$f" || exit 2
      [ "$(jq -r .version "$f")" = "$version" ] || { echo "couldn't set $f's version" >&2; exit 2; }
      printf '%s\n' "$f" ;;
  esac
done < "$list" > "$list.changed" || { cat "$list.changed"; rm -f "$list.changed"; exit 2; }
cat "$list.changed"
changed=$(cat "$list.changed"); rm -f "$list.changed"

# Other lines still holding the old version: a README badge, a constant. The caller judges each.
[ -n "$old" ] || exit 0
git grep -n -F -e "$old" -- . ':!CHANGELOG.md' ':!*.lock' ':!*-lock.json' ':!*.lockb' 2>/dev/null |
  while IFS= read -r hit; do
    f=${hit%%:*}
    printf '%s\n' "$changed" | grep -qxF -- "$f" && continue
    printf 'check: %s\n' "$hit"
  done
exit 0
