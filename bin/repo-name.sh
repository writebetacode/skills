#!/bin/sh
# Prints the name a repo goes by in the knowledge vault and in its review files: the name of the repos/*.md hub whose
# origin property is the main checkout's origin URL (compared without scheme, user, port separator or .git), else the
# last part of origin's path, else the main checkout's folder name. A folder outside a repo: its own name.
# --hubs <folder>: the hubs looked through are that folder's, not the vault's repos/; exit 3 when none holds the origin.
# Usage: repo-name.sh [--hubs <folder>] [path]
hubs= hubs_given=
if [ "$1" = --hubs ]; then
  [ -n "$2" ] || { echo "usage: repo-name.sh [--hubs <folder>] [path]" >&2; exit 1; }
  hubs=$2 hubs_given=1; shift 2
fi
root=$("$(dirname "$0")/main-checkout.sh" "${1:-.}" 2>/dev/null) || root=$(cd "${1:-.}" 2>/dev/null && pwd -P) || { echo "no such folder: ${1:-.}" >&2; exit 1; }
# git@host:a/b.git, ssh://git@host:22/a/b, https://user@host/a/b.git → host/a/b
norm() { printf '%s\n' "$1" | sed -E 's#^[a-z+]+://##; s#^[^@/]*@##; s#:[0-9]+/#/#; s#:#/#; s#\.git/?$##; s#/+$##' | tr 'A-Z' 'a-z'; }
origin=$(git -C "$root" remote get-url origin 2>/dev/null)
if [ -n "$origin" ]; then
  want=$(norm "$origin")
  [ -n "$hubs" ] || { vault=$("$(dirname "$0")/vault-root.sh" 2>/dev/null) && hubs=$vault/repos; }
  if [ -n "$hubs" ] && [ -d "$hubs" ]; then
    for f in "$hubs"/*.md; do
      [ -f "$f" ] || continue
      # The origin property in the note's frontmatter, quotes dropped.
      o=$(awk 'NR == 1 && $0 != "---" { exit } NR > 1 && $0 == "---" { exit }
        /^origin:/ { sub(/^origin:[[:space:]]*/, ""); gsub(/^["'\'']|["'\'']$/, ""); print; exit }' "$f")
      [ -n "$o" ] && [ "$(norm "$o")" = "$want" ] && { basename "$f" .md; exit 0; }
    done
  fi
  basename "$want"
  [ -z "$hubs_given" ] || exit 3
  exit 0
fi
basename "$root"
[ -z "$hubs_given" ] || exit 3
