#!/bin/sh
# Prints the folder a skill keeps its records of one area in: plan, research or reviews. With a knowledge vault set
# (vault-root.sh): <vault>/plans, <vault>/research or <vault>/reviews/<repo-name.sh's name>, made on --write. With none:
# ai-dir.sh's answer, the main checkout's .ai/<area>. Exit 2: the vault is set but can't be reached, or ai-dir.sh's 2.
# Usage: record-dir.sh [--write] <area> [path]
write=
[ "$1" = --write ] && write=1
area=${write:+$2}; area=${area:-$1}
path=${write:+$3}; [ -n "$write" ] || path=$2
case $area in plan | research | reviews) ;; *) echo "usage: record-dir.sh [--write] plan|research|reviews [path]" >&2; exit 1 ;; esac
vault=$("$(dirname "$0")/vault-root.sh")
case $? in
  0) ;;
  1) exec "$(dirname "$0")/ai-dir.sh" "$@" ;;
  *) exit 2 ;;
esac
case $area in
  plan) dir=$vault/plans ;;
  research) dir=$vault/research ;;
  reviews) name=$("$(dirname "$0")/repo-name.sh" "${path:-.}") || exit 1; dir=$vault/reviews/$name ;;
esac
[ -z "$write" ] || mkdir -p "$dir" || { echo "can't make $dir" >&2; exit 1; }
echo "$dir"
