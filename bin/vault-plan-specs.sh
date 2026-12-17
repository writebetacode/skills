#!/bin/sh
# A plan's record of where each spec started: the `spec:` line of its status.md, `spec: <draft | approved <date>>:
# <area> <repo>@<commit> <path>, …`, kept by one script so plan writes it and build reads it the same way.
#
# set <plan folder> <area> <repo path> <spec path>
#   Puts `<area> <repo>@<commit> <spec path>` on the line, replacing that area's entry: <repo> is the folder name of
#   the repo's main checkout (main-checkout.sh), never a worktree's, since build matches entries by it; <commit> is
#   origin/<default>'s (no origin: the local <default>'s; no commits: none), as fetched already: it reads, never
#   fetches. When the plan has no specs/<area>.md yet, it starts it from <spec path> at that commit (empty when the
#   path isn't there). Prints `copied`, `new` (started empty) or `kept` (a copy was already there).
# list <plan folder> [<repo>]
#   Prints `<area> <repo> <commit> <path>` per entry, only <repo>'s when named.
#
# Writes only inside the plan folder, which must be in the knowledge vault when one is set.
# Exit 1: a plan folder outside the vault. Exit 2: anything else (no status.md, no `spec:` line, not a repo).
# Usage: vault-plan-specs.sh set <plan folder> <area> <repo path> <spec path> | vault-plan-specs.sh list <plan folder> [<repo>]
use="usage: vault-plan-specs.sh set <plan folder> <area> <repo path> <spec path> | vault-plan-specs.sh list <plan folder> [<repo>]"
verb=${1:-} plan=${2:-}
[ -n "$plan" ] || { echo "$use" >&2; exit 2; }
status=$plan/status.md
[ -f "$status" ] || { echo "no status.md in $plan" >&2; exit 2; }
grep -q '^spec: ' "$status" || { echo "no spec: line in $status" >&2; exit 2; }
# The entries, one `<area> <repo> <commit> <path>` per line.
entries() { sed -n 's/^spec: [^:]*: //p' "$status" | tr ',' '\n' | awk 'NF == 3 { split($2, r, "@"); print $1, r[1], r[2], $3 }'; }
case $verb in
  list)
    entries | awk -v r="${3:-}" 'r == "" || $2 == r' ;;
  set)
    area=${3:?$use} repo=${4:?$use} path=${5:?$use}
    vault=$("$(dirname "$0")/vault-root.sh" 2>/dev/null)
    if [ -n "$vault" ]; then
      real=$(cd "$plan" && pwd -P)
      case $real/ in "$vault"/*) ;; *) echo "$plan isn't in the knowledge vault at $vault" >&2; exit 1 ;; esac
    fi
    git -C "$repo" rev-parse --git-dir >/dev/null 2>&1 || { echo "$repo isn't a git repo" >&2; exit 2; }
    main=$(cd "$repo" && "$(dirname "$0")/main-checkout.sh") || exit 2
    name=$(basename "$main")
    default=$(cd "$repo" && "$(dirname "$0")/default-branch.sh") || exit 2
    if git -C "$repo" remote get-url origin >/dev/null 2>&1; then ref=origin/$default; else ref=$default; fi
    commit=$(git -C "$repo" rev-parse -q --verify "$ref^{commit}") || commit=none
    entry="$area $name@$commit $path"
    awk -v a="$area" -v e="$entry" '
      /^spec: / && !done {
        head = $0; rest = ""
        if (match($0, /^spec: [^:]*: /)) { head = substr($0, 1, RLENGTH - 2); rest = substr($0, RLENGTH + 1) }
        n = split(rest, parts, /, */); out = ""
        for (i = 1; i <= n; i++) { split(parts[i], w, " "); if (parts[i] == "" || w[1] == a) continue; out = out (out == "" ? "" : ", ") parts[i] }
        out = out (out == "" ? "" : ", ") e
        print head ": " out; done = 1; next
      }
      { print }
    ' "$status" > "$status.tmp" && mv "$status.tmp" "$status" || exit 2
    copy=$plan/specs/$area.md
    if [ -f "$copy" ]; then echo kept; exit 0; fi
    mkdir -p "$plan/specs" || exit 2
    if [ "$commit" != none ] && git -C "$repo" cat-file -e "$commit:$path" 2>/dev/null; then
      git -C "$repo" show "$commit:$path" > "$copy" || exit 2
      echo copied
    else
      : > "$copy" || exit 2
      echo new
    fi ;;
  *) echo "$use" >&2; exit 2 ;;
esac
