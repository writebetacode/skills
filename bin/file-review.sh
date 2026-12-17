#!/bin/sh
# Files away a PR review once its PR has merged or closed, the same way whichever skill gets there first: removes the
# review's copy of the code (${TMPDIR:-/tmp}/review-<repo>-<number>, never by force: one with changes is kept, said; one
# whose folder is already gone, after a reboot say, pruned from <checkout>'s worktrees) and its post folder
# (${TMPDIR:-/tmp}/review-post-<repo>-<number>), then moves the file from active/ to merged/ or closed/ beside it
# (vault-note.sh move) and sets its status to match. The file is never deleted. Prints `kept <worktree>: <why>` for a
# copy it kept, then `filed <new path>`. Exit 3: a file of that name is already there (vault-note.sh's exit). Exit 2:
# anything else.
# Usage: file-review.sh <review file> merged|closed [<checkout, default the current folder>]
use="usage: file-review.sh <review file> merged|closed [<checkout>]"
file=${1:?$use} state=${2:?$use} checkout=${3:-.}
case $state in merged | closed) ;; *) echo "$use" >&2; exit 2 ;; esac
[ -f "$file" ] || { echo "no such review file: $file" >&2; exit 2; }
name=$(basename "$file" .md)
tree=${TMPDIR:-/tmp}/review-$name
if [ -d "$tree" ]; then
  main=$("$(dirname "$0")/main-checkout.sh" "$tree" 2>/dev/null)
  if [ -n "$main" ] && why=$(git -C "$main" worktree remove "$tree" 2>&1); then :
  else echo "kept $tree: ${why:-not a worktree of a repo here}" | head -n 1
  fi
else
  # Still registered, a later `worktree add` there would fail; prune drops only worktrees whose folder is gone.
  main=$("$(dirname "$0")/main-checkout.sh" "$checkout" 2>/dev/null) && git -C "$main" worktree prune 2>/dev/null
fi
[ -d "${TMPDIR:-/tmp}/review-post-$name" ] && rm -r "${TMPDIR:-/tmp}/review-post-$name"
dest=$("$(dirname "$0")/vault-note.sh" move "$file" "$(dirname "$(dirname "$file")")/$state") || exit $?
"$(dirname "$0")/vault-note.sh" set "$dest" status "$state" >/dev/null || exit 2
echo "filed $dest"
