#!/bin/sh
# The diff a local review reads, new files included, written to a temp file; the checkout and its index only read.
# Where it starts:
#   a base named → the merge-base of HEAD with origin/<base>, else with the local <base>;
#   none, with uncommitted changes (staged, unstaged or new files) → HEAD, so the review is of that work alone;
#   none, nothing uncommitted → the merge-base of HEAD with origin/<default>, or <default> with no origin.
# The diff runs from that start to the working tree, then each new file git doesn't ignore, as a diff from nothing.
# Prints `<start commit> <patch path>`. Exit 1, saying why: no such base, or no merge-base with it. Exit 2: git failed.
# Usage: diff.sh [<base>]
base=${1:-}
bin=$(cd "$(dirname "$0")/../../bin" && pwd -P)
top=$(git rev-parse --show-toplevel 2>/dev/null) || { echo "not in a git repo" >&2; exit 2; }
cd "$top" || exit 2
if [ -n "$base" ]; then
  if git rev-parse -q --verify "refs/remotes/origin/$base" >/dev/null; then ref=origin/$base
  elif git rev-parse -q --verify "$base^{commit}" >/dev/null; then ref=$base
  else echo "no base $base here, neither origin/$base nor a local $base" >&2; exit 1
  fi
  start=$(git merge-base HEAD "$ref") || { echo "HEAD and $ref share no history: no merge-base" >&2; exit 1; }
elif [ -n "$(git status --porcelain --untracked-files=normal | head -n 1)" ]; then
  start=$(git rev-parse HEAD) || exit 2
else
  default=$("$bin/wbc" repo default-branch) || exit 2
  if git remote get-url origin >/dev/null 2>&1; then ref=origin/$default; else ref=$default; fi
  start=$(git merge-base HEAD "$ref") || { echo "HEAD and $ref share no history: no merge-base" >&2; exit 1; }
fi
patch=$(mktemp "${TMPDIR:-/tmp}/review-diff.XXXXXX") || exit 2
git diff "$start" > "$patch" || exit 2
# `--no-index` exits 1 whenever the files differ, which a new file always does.
git ls-files -z -o --exclude-standard | tr '\0' '\n' | while IFS= read -r f; do
  git diff --no-index -- /dev/null "$f" >> "$patch"
  [ $? -le 1 ] || exit 2
done || exit 2
printf '%s %s\n' "$start" "$patch"
