#!/bin/sh
# Files away each PR review whose PR has merged or closed, for the standup: per active repo (`wbc day repos`), each file
# in that repo's reviews/<repo>/active/ (`wbc vault records reviews`) is checked against its host by the PR link on its title line
# (`# [PR #n](<url>): …`), and a merged or closed one goes through `wbc review file`. An open one stays where it is.
# Prints that command's lines (`kept <worktree>: <why>`, `filed <path>`), and `not-checked <file>: <why>` for a file
# whose PR it couldn't read (no link, or the host didn't answer). Exit 2: no vault, or it can't be reached.
# Usage: done-reviews.sh
bin=$(dirname "$0")/../../bin
"$bin/wbc" vault root >/dev/null || exit 2
"$bin/wbc" day repos | while IFS= read -r checkout; do
  dir=$("$bin/wbc" vault records reviews "$checkout") || exit 2
  for f in "$dir"/active/*.md; do
    [ -f "$f" ] || continue
    url=$(awk '/^# \[/ { if (match($0, /\]\([^)]*\)/)) print substr($0, RSTART + 2, RLENGTH - 3); exit }' "$f")
    [ -n "$url" ] || { echo "not-checked $f: no PR link on its title line"; continue; }
    said=$("$bin/wbc" pr view "$url" 2>&1) || { echo "not-checked $f: $(printf '%s\n' "$said" | head -n 1)"; continue; }
    case $(printf '%s\n' "$said" | sed -n 's/^state: \([a-z]*\).*/\1/p' | head -n 1) in
      merged) "$bin/wbc" review file "$f" merged "$checkout" ;;
      closed) "$bin/wbc" review file "$f" closed "$checkout" ;;
    esac
  done
done
