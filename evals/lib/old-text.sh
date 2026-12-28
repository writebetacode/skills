# Sourced by suite.sh. old_text <repo>: prints a worktree of <repo>'s origin/<default> (fetched), at
# ${TMPDIR:-/tmp}/<repo folder>-old-text, made or moved there, with <repo>'s evals/ copied in so old and new text run
# the same cases. trust_flag <dir> <repo>: prints --trust-plugin when <dir> is a worktree of <repo>, its own code.
old_text() {
  ot_repo=$1 ot_dir=${TMPDIR:-/tmp}/$(basename "$1")-old-text
  ot_base=$("$ot_repo/bin/wbc" repo default-branch "$ot_repo") || return 1
  # Whole names: a tag, or a branch here, can be called main or origin/main.
  ot_ref=refs/remotes/origin/$ot_base
  git -C "$ot_repo" fetch -q origin "+refs/heads/$ot_base:$ot_ref" || return 1
  if [ -d "$ot_dir" ]; then
    # Forced: its evals/ is this branch's copy, which the checkout would otherwise refuse to overwrite.
    git -C "$ot_dir" checkout -q -f --detach "$ot_ref" || return 1
  else
    # Forced: git still lists one whose folder was cleared from the temp folder.
    git -C "$ot_repo" worktree add -q -f --detach "$ot_dir" "$ot_ref" || return 1
  fi
  # Results aside: gitignored, large, some of their folders sealed.
  rm -r "$ot_dir/evals" && (cd "$ot_repo" && tar cf - --exclude evals/results evals) | (cd "$ot_dir" && tar xf -) || return 1
  (cd "$ot_dir" && pwd -P)
}
ot_common() { (cd "$1" && cd "$(git rev-parse --git-common-dir 2>/dev/null)" 2>/dev/null && pwd -P); }
trust_flag() {
  [ "$1" != "$2" ] && [ -n "$(ot_common "$2")" ] && [ "$(ot_common "$1")" = "$(ot_common "$2")" ] && echo --trust-plugin
}
