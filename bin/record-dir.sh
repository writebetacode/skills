#!/bin/sh
# Prints the folder a skill keeps its records of one area in: plan, research or reviews. With a knowledge vault set
# (vault-root.sh): <vault>/plans, <vault>/research or <vault>/reviews/<repo-name.sh's name>, made on --write. With none:
# ai-dir.sh's answer, the main checkout's .ai/<area>; --write reviews first moves each review file of the old layout,
# <number>.md right in that folder, to active/<repo-name.sh's name>-<number>.md, leaving one whose target exists.
# With a vault set, a repo whose main checkout's .ai/<area> still holds a file (dotfiles aside) exits 2 too, saying so:
# a record written to the vault beside it would start a second copy, and /wbc:setup moves them in.
# Exit 2: the vault is set but can't be reached, its .ai/<area> still holds files, or ai-dir.sh's 2.
# Usage: record-dir.sh [--write] <area> [path]
write=
[ "$1" = --write ] && write=1
area=${write:+$2}; area=${area:-$1}
path=${write:+$3}; [ -n "$write" ] || path=$2
case $area in plan | research | reviews) ;; *) echo "usage: record-dir.sh [--write] plan|research|reviews [path]" >&2; exit 1 ;; esac
vault=$("$(dirname "$0")/vault-root.sh")
case $? in
  0) ;;
  1)
    [ -n "$write" ] && [ "$area" = reviews ] || exec "$(dirname "$0")/ai-dir.sh" "$@"
    dir=$("$(dirname "$0")/ai-dir.sh" "$@") || exit $?
    name=
    for f in "$dir"/*.md; do
      n=$(basename "$f" .md)
      case $n in '' | *[!0-9]*) continue ;; esac
      [ -f "$f" ] || continue
      [ -n "$name" ] || name=$("$(dirname "$0")/repo-name.sh" "${path:-.}") || exit 1
      to=$dir/active/$name-$n.md
      if [ -e "$to" ]; then echo "left $f: $to is already there" >&2; continue; fi
      mkdir -p "$dir/active" && mv "$f" "$to" || { echo "can't move $f to $to" >&2; exit 1; }
    done
    echo "$dir"
    exit 0 ;;
  *) exit 2 ;;
esac
if root=$("$(dirname "$0")/main-checkout.sh" "${path:-.}" 2>/dev/null) &&
  [ -n "$(find "$root/.ai/$area" -type f ! -name '.*' 2>/dev/null | head -n 1)" ]; then
  echo "$root/.ai/$area still holds files: /wbc:setup moves them into the vault, naming any it can't move" >&2
  exit 2
fi
case $area in
  plan) dir=$vault/plans ;;
  research) dir=$vault/research ;;
  reviews) name=$("$(dirname "$0")/repo-name.sh" "${path:-.}") || exit 1; dir=$vault/reviews/$name ;;
esac
[ -z "$write" ] || mkdir -p "$dir" || { echo "can't make $dir" >&2; exit 1; }
echo "$dir"
