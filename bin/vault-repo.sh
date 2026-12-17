#!/bin/sh
# Prints the path of a repo's hub in your knowledge vault, made when missing: the hub in the repos folder (default
# <vault>/repos) whose origin is the repo's (as repo-name.sh compares them), else repos/<repo-name.sh's name>.md, made
# through vault-note.sh with origin set; a hub of that name with no origin is claimed the same way. Two repos never
# share a hub: exit 3 when a hub of that name holds another origin, its path printed. Exit 2: no vault set and no
# repos folder given. Changes nothing outside the repos folder.
# Usage: vault-repo.sh [<repo path>] [<repos folder>]
bin=$(dirname "$0")
repo=${1:-.} dir=$2
if [ -z "$dir" ]; then
  vault=$("$bin/vault-root.sh") || exit 2
  dir=$vault/repos
fi
name=$("$bin/repo-name.sh" --hubs "$dir" "$repo")
case $? in
  0) echo "$dir/$name.md"; exit 0 ;;
  3) ;;
  *) exit 1 ;;
esac
root=$("$bin/main-checkout.sh" "$repo" 2>/dev/null) || root=$repo
origin=$(git -C "$root" remote get-url origin 2>/dev/null)
hub=$("$bin/vault-note.sh" new repo "$name" "$dir")
case $? in
  0) ;;
  3) o=$(awk 'NR == 1 && $0 != "---" { exit } NR > 1 && $0 == "---" { exit } /^origin:[[:space:]]*[^[:space:]]/ { print; exit }' "$hub")
     [ -z "$o" ] || { echo "$hub"; exit 3; } ;;
  *) exit 1 ;;
esac
[ -z "$origin" ] || "$bin/vault-note.sh" set "$hub" origin "$origin" >/dev/null || exit 1
echo "$hub"
