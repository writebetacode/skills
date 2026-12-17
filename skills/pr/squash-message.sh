#!/bin/sh
# A squash merge's message from the commits it squashes (origin/<base>..origin/<branch>, merges aside), so every
# co-author is credited exactly once and the subject matches the base's history; the model picks only the bullets.
#
# --bullets <base> <branch>
#   Prints each distinct `- ` line from those commits' bodies, newest commit first, to pick up to 5 why-bullets from.
#
# [--whole] <base> <branch> <title> <body file> [<pr number>]
#   Reads the chosen bullets on stdin and writes the body to <body file>: the bullets, a blank line, then the credits;
#   with --whole, the subject and a blank line first, the whole message, for a host taking it as one (GitLab).
#   Prints the subject: the title, plus ` (#<pr number>)` when at least half of origin/<base>'s last 20 first-parent
#   subjects end in `(#<digits>)` (GitHub's habit).
#   Credits, one `Co-Authored-By:` line per co-author, newest first: each commit's own Co-Authored-By values, copied
#   exactly, newest kept per co-author, where a model (no email, or a `noreply@` one) is known by its name before ` (`
#   or ` <`, so `Claude Opus 4.5 (1M context) (…)` and `Claude Opus 4.5 (…)` are one, and a person by email; then
#   `<name> <email>` for each other author of those commits not yet credited. Anyone with your `git config user.email`
#   is left out: you're the PR's author.
# Exit 1: no commits to squash. Exit 2: anything else (no such branch on origin).
# Usage: squash-message.sh --bullets <base> <branch> |
#        squash-message.sh [--whole] <base> <branch> <title> <body file> [<pr number>]
use="usage: squash-message.sh --bullets <base> <branch> | squash-message.sh [--whole] <base> <branch> <title> <body file> [<pr number>]"
mode=message whole=
[ "${1:-}" = --whole ] && { whole=1; shift; }
[ "${1:-}" = --bullets ] && { mode=bullets; shift; }
base=${1:?$use} branch=${2:?$use}
for r in "$base" "$branch"; do
  git rev-parse -q --verify "refs/remotes/origin/$r" >/dev/null || { echo "no origin/$r here: fetch first" >&2; exit 2; }
done
range=origin/$base..origin/$branch
commits=$(git rev-list --no-merges "$range") || exit 2
[ -n "$commits" ] || { echo "nothing to squash: $range has no commits" >&2; exit 1; }

if [ "$mode" = bullets ]; then
  for c in $commits; do git log -1 --format=%b "$c"; done | awk '/^- / && !seen[$0]++'
  exit 0
fi

title=${3:?$use} out=${4:?$use} pr=${5:-}
me=$(git config user.email | tr '[:upper:]' '[:lower:]')

# The subject: GitHub's (#n) ending when the base's history uses it.
subject=$title
case $pr in
  '' | *[!0-9]*) ;;
  *)
    case $title in *"(#$pr)") ;; *)
      n=$(git log --first-parent -20 --format=%s "origin/$base" | grep -c '')
      hits=$(git log --first-parent -20 --format=%s "origin/$base" | grep -cE '\(#[0-9]+\)$')
      [ "$n" -gt 0 ] && [ $((hits * 2)) -ge "$n" ] && subject="$title (#$pr)" ;;
    esac ;;
esac

{
  # The chosen bullets, as given.
  awk 'NF' | sed 's/[[:space:]]*$//'
  printf '\n'
  # Each commit's co-authors, newest first, then each author, as `<key>\t<line>`; the first line per key wins.
  for c in $commits; do
    git log -1 --format='%(trailers:key=Co-Authored-By,valueonly,unfold)' "$c" | awk 'NF' |
      while IFS= read -r v; do printf 'co\t%s\n' "$v"; done
  done
  for c in $commits; do printf 'au\t%s\n' "$(git log -1 --format='%an <%ae>' "$c")"; done
} | awk -F '\t' -v me="$me" '
  # Before the first tab-less line ends, everything is a bullet; afterwards, credit rows.
  !credits && /^$/ { credits = 1; print ""; next }
  !credits { print; next }
  {
    v = $2; email = ""
    if (match(v, /<[^>]*>/)) email = tolower(substr(v, RSTART + 1, RLENGTH - 2))
    if (email != "" && email == me) next
    if (email == "" || email ~ /^noreply@/) {
      name = v; sub(/ [(<].*$/, "", name); key = "model:" name
    } else key = "person:" email
    if (key in seen) next
    seen[key] = 1
    lines[++n] = "Co-Authored-By: " v
  }
  END { for (i = 1; i <= n; i++) print lines[i] }
' > "$out" || exit 2
# No credits: drop the blank line left after the bullets.
awk '{ l[NR] = $0 } END { last = NR; while (last > 0 && l[last] == "") last--; for (i = 1; i <= last; i++) print l[i] }' "$out" > "$out.tmp" &&
  mv "$out.tmp" "$out" || exit 2
[ -z "$whole" ] || { { printf '%s\n\n' "$subject"; cat "$out"; } > "$out.tmp" && mv "$out.tmp" "$out"; } || exit 2
printf '%s\n' "$subject"
