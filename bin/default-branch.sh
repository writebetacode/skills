#!/bin/sh
# Prints origin's default branch for the repo at $1 (default: the current directory), refreshed from origin: main, not
# origin/main. When there is no origin remote, falls back to the first existing local branch among git's init.defaultBranch,
# main, master, or otherwise the current branch (covering custom names and unborn repos). Fails if origin exists with no
# default branch, or if detached with no local default.
cd "${1:-.}" || exit 1
if git remote get-url origin > /dev/null 2>&1; then
  git remote set-head origin -a > /dev/null 2>&1
  ref=$(git symbolic-ref --short refs/remotes/origin/HEAD 2>/dev/null) || { echo "origin has no default branch" >&2; exit 1; }
  echo "${ref#origin/}"
  exit 0
fi
init=$(git config --get init.defaultBranch 2>/dev/null)
if [ -n "$init" ] && git show-ref --verify -q "refs/heads/$init"; then echo "$init"; exit 0; fi
for b in main master; do
  if git show-ref --verify -q "refs/heads/$b"; then echo "$b"; exit 0; fi
done
git symbolic-ref --short HEAD 2>/dev/null && exit 0
echo "no local default branch" >&2
exit 1
