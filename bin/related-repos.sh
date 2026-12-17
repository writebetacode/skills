#!/bin/sh
# Prints the "## Related repos" entries of a folder's main checkout (default: the current folder; outside a repo, the
# folder itself), from its CLAUDE.md and CLAUDE.local.md, one per line, tab-separated: name, absolute path resolved from
# that checkout, how they relate. An entry with no (path) gets the sibling folder named for the name's last part. Paths
# print whether or not they exist. Exits 2 where main-checkout.sh does (a git folder or a bare repo's own folder).
# --origin <url>: only `<name>\t<path>` of the one checkout, that main checkout or a related repo's, whose origin is the
# url, or holds it (a PR or MR link): compared as repo-name.sh compares origins, its host through host.sh --name, so
# SSH, HTTPS and SSH aliases match. Exit 1: none.
# Usage: related-repos.sh [--origin <url>] [path]
want=
if [ "$1" = --origin ]; then
  [ -n "$2" ] || { echo "usage: related-repos.sh [--origin <url>] [path]" >&2; exit 1; }
  # git@host:a/b.git, ssh://git@host:22/a/b, https://user@host/a/b.git → host/a/b, as repo-name.sh does
  norm() { printf '%s\n' "$1" | sed -E 's#^[a-z+]+://##; s#^[^@/]*@##; s#:[0-9]+/#/#; s#:#/#; s#\.git/?$##; s#/+$##' | tr 'A-Z' 'a-z'; }
  # Its host as host.sh --name gives each checkout's, so an SSH alias in it matches too.
  want=$(printf '%s' "$("$(dirname "$0")/host.sh" --name "$2")" | tr 'A-Z' 'a-z')/$(norm "$2" | cut -d/ -f2-); shift 2
fi
root=$("$(dirname "$0")/main-checkout.sh" "${1:-.}" 2>/dev/null)
case $? in
  0) ;;
  1) root=$(cd "${1:-.}" 2>/dev/null && pwd -P) || { echo "no such folder: ${1:-.}" >&2; exit 1; } ;;
  *) echo "no checkout to read Related repos from in ${1:-.}: it's a git folder or a bare repo's own folder" >&2; exit 2 ;;
esac
entries() {
for f in "$root/CLAUDE.md" "$root/CLAUDE.local.md"; do
  [ -f "$f" ] || continue
  # Each "- name (path): how" line under "## Related repos", up to the next "## " heading.
  awk '/^## /{on = ($0 ~ /^## Related repos[[:space:]]*$/); next}
    on && /^- / { s = substr($0, 3); path = ""; match(s, /^[^ :]+/)
      name = substr(s, 1, RLENGTH); how = substr(s, RLENGTH + 1)
      if (match(how, /^ *\([^)]*\)/)) { path = substr(how, 1, RLENGTH); how = substr(how, RLENGTH + 1); sub(/^ *\(/, "", path); sub(/\)$/, "", path) }
      sub(/[[:space:]]+$/, "", name); sub(/^[[:space:]]*:?[[:space:]]*/, "", how)
      if (path == "") { n = split(name, part, "/"); path = "../" part[n] }
      printf "%s\t%s\t%s\n", name, path, how }' "$f"
done | while IFS="$(printf '\t')" read -r name path how; do
  case $path in /*) ;; "~"/*) path=$HOME/${path#"~"/} ;; *) path=$root/$path ;; esac
  [ -d "$path" ] && path=$(cd "$path" && pwd -P)
  printf '%s\t%s\t%s\n' "$name" "$path" "$how"
done
}
[ -n "$want" ] || { entries; exit 0; }
here=$(dirname "$0"); here=$(cd "$here" && pwd -P)
{ printf '%s\t%s\n' "$("$here/repo-name.sh" "$root")" "$root"; entries | cut -f1,2; } |
while IFS="$(printf '\t')" read -r name path; do
  o=$(git -C "$path" remote get-url origin 2>/dev/null) || continue
  host=$(cd "$path" && "$here/host.sh" --name 2>/dev/null) || continue
  key=$(printf '%s' "$host" | tr 'A-Z' 'a-z')/$(norm "$o" | cut -d/ -f2-)
  case $want in "$key" | "$key"/*) printf '%s\t%s\n' "$name" "$path"; exit 3 ;; esac
done
[ $? -eq 3 ] && exit 0
exit 1
