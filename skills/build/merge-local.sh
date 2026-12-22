#!/bin/sh
# Merges a finished branch in a repo with no origin remote, where there's no PR to do it: moves <base>, the local branch
# it was cut from, up to <branch>, fast-forward only, in whichever checkout holds it, then has prune-merged.sh switch to
# <base> and delete <branch>, or say why it's kept (a linked worktree keeps the branch it's on, a checkout with
# uncommitted changes too). Prints what it merged, then what prune-merged.sh did. <base> is given, never guessed: with
# <branch> checked out and no remote, `wbc repo default-branch` can't tell a default branch git's config doesn't name.
# Exit 1, with why, changing nothing: there is an origin, either branch isn't there, they're the same, <base> has
# commits <branch> lacks, or git refuses (uncommitted changes where <base> is checked out clash).
# Usage: merge-local.sh <branch> <base>
[ $# -eq 2 ] || { echo "usage: merge-local.sh <branch> <base>" >&2; exit 1; }
b=$1 d=$2
bin=$(dirname "$0")/../../bin
git remote get-url origin > /dev/null 2>&1 && { echo "this repo has an origin remote, so $b goes through a PR" >&2; exit 1; }
for r in "$b" "$d"; do git show-ref --verify -q "refs/heads/$r" || { echo "no local branch $r" >&2; exit 1; }; done
[ "$b" != "$d" ] || { echo "$b is its own base: nothing to merge" >&2; exit 1; }
git merge-base --is-ancestor "$d" "$b" ||
  { echo "$d has commits $b lacks: rebase $b onto $d, run the tests again, then merge" >&2; exit 1; }
at=$(git worktree list --porcelain | awk -v ref="branch refs/heads/$d" '/^worktree / { w = substr($0, 10) } $0 == ref { print w; exit }')
if [ -n "$at" ]; then git -C "$at" merge -q --ff-only "$b" || exit 1
else git fetch -q . "$b:$d" || exit 1
fi
echo "merged $b into $d, now at $(git rev-parse --short "$d")"
"$bin/prune-merged.sh" --base "$d" "$b"
