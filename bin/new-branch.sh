#!/bin/sh
# new-branch.sh <name> [base]: makes branch <name> and switches to it, carrying uncommitted changes.
# Base: origin's default branch, fetched, even when [base] names it, so new work never starts on a stale local copy;
# another [base] (stacking) → that branch locally, else fetched origin/<base>. No origin remote → local branches.
# Exit 1, with why: the name is taken here or on origin, origin can't be reached, the base doesn't exist, or the
# switch fails (git's message: uncommitted changes that clash stay put, never stashed).
[ -n "$1" ] || { echo "usage: new-branch.sh <name> [base]" >&2; exit 1; }
name=$1
base=$2
if git show-ref --verify --quiet "refs/heads/$name"; then
  echo "branch $name already exists here" >&2; exit 1
fi
if git remote get-url origin > /dev/null 2>&1; then
  git ls-remote --exit-code origin "refs/heads/$name" > /dev/null 2>&1
  case $? in
    0) echo "branch $name already exists on origin" >&2; exit 1 ;;
    2) ;;
    *) echo "can't reach origin to check whether $name is taken" >&2; exit 1 ;;
  esac
  default=$("$(dirname "$0")/wbc" repo default-branch) || exit 1
  [ -n "$base" ] || base=$default
  if [ "$base" = "$default" ]; then
    git fetch -q origin "$base" || { echo "can't fetch origin/$base" >&2; exit 1; }
    from=origin/$base
  elif git show-ref --verify --quiet "refs/heads/$base"; then
    from=$base
  else
    git fetch -q origin "$base" 2> /dev/null || { echo "no branch $base here or on origin" >&2; exit 1; }
    from=origin/$base
  fi
else
  [ -n "$base" ] || base=$("$(dirname "$0")/wbc" repo default-branch) || exit 1
  git show-ref --verify --quiet "refs/heads/$base" || { echo "no branch $base here" >&2; exit 1; }
  from=$base
fi
git switch -q --no-track -c "$name" "$from" || exit 1
echo "$name from $from"
