#!/bin/sh
# Prints the path of a repo's hub in your knowledge vault, made when missing: the hub in the repos folder (default
# <vault>/repos) whose origin is the repo's (as `wbc repo name` compares them), else repos/<name>.md, made through
# vault-note.sh with origin set, <name> being --name's or `wbc repo name`'s; a hub of that name with no origin is claimed
# the same way. Two repos never share a hub: exit 3, its path printed, when the name is taken, by a hub holding
# another origin or by a note elsewhere in the vault, saying on stderr what to do next. Exit 2: no vault set and no repos
# folder given. Exit 1: anything else. Changes nothing outside the repos folder.
# Usage: vault-repo.sh [--name <hub name>] [<repo path>] [<repos folder>]
bin=$(dirname "$0")
want=
[ "$1" = --name ] && { want=${2:?usage: vault-repo.sh [--name <hub name>] [<repo path>] [<repos folder>]}; shift 2; }
repo=${1:-.} dir=$2
if [ -z "$dir" ]; then
  vault=$("$bin/vault-root.sh") || exit 2
  dir=$vault/repos
fi
name=$("$bin/wbc" repo name --hubs "$dir" "$repo" 2>/dev/null) && { echo "$dir/$name.md"; exit 0; }
name=$("$bin/wbc" repo name "$repo") || exit 1
[ -z "$want" ] || name=$want
taken() {
  echo "$1"
  echo "the name $name is taken by $1: ask the user for another, then rerun with --name <it> first" >&2
  exit 3
}
root=$("$bin/wbc" repo main "$repo" 2>/dev/null) || root=$repo
origin=$(git -C "$root" remote get-url origin 2>/dev/null)
hub=$("$bin/vault-note.sh" new repo "$name" "$dir")
case $? in
  0) ;;
  3) # Taken: a hub in this folder with no origin is claimed; one with an origin, or any other note, isn't.
     [ "$(cd "$(dirname "$hub")" 2>/dev/null && pwd -P)" = "$(cd "$dir" && pwd -P)" ] || taken "$hub"
     o=$(awk 'NR == 1 && $0 != "---" { exit } NR > 1 && $0 == "---" { exit } /^origin:[[:space:]]*[^[:space:]]/ { print; exit }' "$hub")
     [ -z "$o" ] || taken "$hub" ;;
  *) exit 1 ;;
esac
[ -z "$origin" ] || "$bin/vault-note.sh" set "$hub" origin "$origin" >/dev/null || exit 1
echo "$hub"
