#!/bin/sh
# A throwaway copy of the current repo to try things in (a test, a repro, a proof) without touching the checkout.
#
# add [--changes] [<ref>]
#   A detached worktree of <ref> (default HEAD) in a new folder under ${TMPDIR:-/tmp}; prints its path.
#   --changes (HEAD only) also carries the checkout's uncommitted work into it: staged and unstaged changes alike, and
#   new files git doesn't ignore. The checkout's files and index are only read, never changed.
# remove <path>
#   Removes a copy `add` made, uncommitted changes and all, and git's record of it, from any folder: the copy names its
#   repo (one already gone, after a reboot say, is looked for in the current repo). Refuses any other path.
#
# Exit 1, saying why: a path `add` didn't make, --changes with another ref, or changes that don't apply to the copy.
# Exit 2: anything else (not in a repo, git failed).
# Usage: scratch-worktree.sh add [--changes] [<ref>] | scratch-worktree.sh remove <path>
use="usage: scratch-worktree.sh add [--changes] [<ref>] | scratch-worktree.sh remove <path>"
here() { git rev-parse --show-toplevel 2>/dev/null || { echo "not in a git repo" >&2; exit 2; }; }
verb=${1:-}; shift 2>/dev/null
case $verb in
  add)
    top=$(here) || exit 2
    changes=
    [ "${1:-}" = --changes ] && { changes=1; shift; }
    ref=${1:-HEAD}
    if [ -n "$changes" ] && [ "$(git rev-parse -q --verify "$ref^{commit}")" != "$(git rev-parse HEAD)" ]; then
      echo "--changes carries the checkout's work, which sits on HEAD: leave out the ref" >&2; exit 1
    fi
    dir=$(mktemp -d "${TMPDIR:-/tmp}/scratch.XXXXXX") || exit 2
    dir=$(cd "$dir" && pwd -P)
    git -C "$top" worktree add --quiet --detach "$dir" "$ref" ||
      { rmdir "$dir" 2>/dev/null; echo "couldn't make a worktree of $ref" >&2; exit 2; }
    if [ -n "$changes" ]; then
      patch=$(mktemp "${TMPDIR:-/tmp}/scratch-patch.XXXXXX") || exit 2
      git -C "$top" diff --binary HEAD > "$patch" || { rm -f "$patch"; exit 2; }
      if [ -s "$patch" ] && ! git -C "$dir" apply --whitespace=nowarn "$patch"; then
        rm -f "$patch"; git -C "$top" worktree remove --force "$dir"
        echo "the checkout's changes don't apply to a copy of HEAD" >&2; exit 1
      fi
      rm -f "$patch"
      if [ -n "$(git -C "$top" ls-files -o --exclude-standard | head -n 1)" ]; then
        (cd "$top" && git ls-files -z -o --exclude-standard | tar --null -T - -cf -) | tar -xf - -C "$dir" || exit 2
      fi
    fi
    printf '%s\n' "$dir" ;;
  remove)
    path=${1:?$use}
    real=$(cd "$path" 2>/dev/null && pwd -P) || real=$path
    case ${real##*/} in scratch.*) ;; *) echo "$path isn't a copy scratch-worktree.sh made" >&2; exit 1 ;; esac
    top=$(git -C "$real" worktree list --porcelain 2>/dev/null | sed -n '1s/^worktree //p')
    [ -n "$top" ] || top=$(here) || exit 2
    git -C "$top" worktree list --porcelain | grep -qxF "worktree $real" ||
      { echo "$path isn't one of this repo's worktrees" >&2; exit 1; }
    git -C "$top" worktree remove --force "$real" || exit 2
    git -C "$top" worktree prune ;;
  *) echo "$use" >&2; exit 2 ;;
esac
