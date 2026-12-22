#!/bin/sh
# Cleans up after a merge, in the current checkout. In a linked worktree, or when it can't switch (uncommitted changes,
# the default branch checked out elsewhere), only fetches with pruning (when origin exists) and stays put; else switches
# to the default branch and pulls with pruning (or stays local when there is no origin remote). Then deletes each named
# local branch that's checked out in no worktree and fully merged into origin's default branch (or the local default
# branch when there is no origin): merging it would change nothing, so squash merges count. Prints each branch it
# deletes or keeps, with why (the branch this checkout stayed on: why it stayed); a step that fails keeps the branch.
# --base <branch> names the default branch, for a repo with no origin whose default git's config doesn't name.
# Usage: prune-merged.sh [--base <branch>] <branch>...
d=
[ "$1" = --base ] && [ $# -gt 1 ] && { d=$2; shift 2; }
[ $# -gt 0 ] || { echo "usage: prune-merged.sh [--base <branch>] <branch>..." >&2; exit 1; }
[ -n "$d" ] || d=$("$(dirname "$0")/wbc" repo default-branch) || exit 1
has_origin=
git remote get-url origin > /dev/null 2>&1 && has_origin=1
stay=
if [ "$(git rev-parse --path-format=absolute --git-dir)" != "$(git rev-parse --path-format=absolute --git-common-dir)" ]; then
  stay="a linked worktree keeps its branch"
elif [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  stay="uncommitted changes"
elif ! err=$(git switch -q "$d" 2>&1); then
  stay="couldn't switch to $d: $(printf '%s\n' "$err" | head -n 1)"
fi
if [ -n "$has_origin" ]; then
  if [ -n "$stay" ]; then
    synced=$(git fetch -q --prune origin 2>&1) || { for b; do echo "kept $b: fetch failed: $synced"; done; exit 1; }
  else
    synced=$(git pull -q --prune 2>&1) || { for b; do echo "kept $b: pull failed: $synced"; done; exit 1; }
  fi
  base=origin/$d
else
  base=$d
fi
here=$(git branch --show-current)
tree=$(git rev-parse "$base^{tree}") || exit 1
for b; do
  if ! git show-ref --verify -q "refs/heads/$b"; then echo "$b: no local branch"
  elif [ -n "$stay" ] && [ "$b" = "$here" ]; then echo "kept $b: still checked out here ($stay)"
  elif git worktree list --porcelain | grep -qx "branch refs/heads/$b"; then echo "kept $b: checked out in a worktree"
  else
    # Exit 1 is a conflict, so not merged; above 1, git couldn't run it (--write-tree needs git 2.38).
    m=$(git merge-tree --write-tree "$base" "$b" 2>/dev/null); s=$?
    if [ "$s" -gt 1 ]; then echo "kept $b: git merge-tree --write-tree failed: it needs git 2.38 or later"
    elif [ "$m" != "$tree" ]; then echo "kept $b: not fully merged into $base"
    elif git branch -q -D "$b"; then echo "deleted $b"
    else echo "kept $b: git branch -D failed"
    fi
  fi
done
