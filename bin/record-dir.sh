#!/bin/sh
# Prints the folder in your knowledge vault (vault-root.sh) where a skill keeps its records of one area: <vault>/plans,
# <vault>/research or <vault>/reviews/<the repo's name, per `wbc repo name`>, made on --write.
# Exit 2: no vault is set (/wbc:setup makes one) or it can't be reached, said on stderr.
# Usage: record-dir.sh [--write] <area> [path]
write=
[ "$1" = --write ] && write=1
area=${write:+$2}; area=${area:-$1}
path=${write:+$3}; [ -n "$write" ] || path=$2
case $area in plan | research | reviews) ;; *) echo "usage: record-dir.sh [--write] plan|research|reviews [path]" >&2; exit 1 ;; esac
vault=$("$(dirname "$0")/vault-root.sh")
case $? in
  0) ;;
  1) echo "no knowledge vault set: /wbc:setup makes one" >&2; exit 2 ;;
  *) exit 2 ;;
esac
case $area in
  plan) dir=$vault/plans ;;
  research) dir=$vault/research ;;
  reviews) name=$("$(dirname "$0")/wbc" repo name "${path:-.}") || exit 1; dir=$vault/reviews/$name ;;
esac
[ -z "$write" ] || mkdir -p "$dir" || { echo "can't make $dir" >&2; exit 1; }
echo "$dir"
