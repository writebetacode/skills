#!/bin/sh
# Files away each PR review whose PR has merged or closed, for the standup: per active repo (active-repos.sh), each file
# in that repo's reviews/<repo>/active/ (`wbc vault records reviews`) is checked against its host by the PR link on its title line
# (`# [PR #n](<url>): …`), and a merged or closed one goes through `wbc review file`. An open one stays where it is.
# Prints that command's lines (`kept <worktree>: <why>`, `filed <path>`), and `not-checked <file>: <why>` for a file
# whose PR it couldn't read (no link, or the host didn't answer). Exit 2: no vault, or it can't be reached.
# Usage: done-reviews.sh
bin=$(dirname "$0")/../../bin
"$bin/wbc" vault root >/dev/null || exit 2
"$(dirname "$0")/active-repos.sh" | while IFS= read -r checkout; do
  dir=$("$bin/wbc" vault records reviews "$checkout") || exit 2
  for f in "$dir"/active/*.md; do
    [ -f "$f" ] || continue
    url=$(awk '/^# \[/ { if (match($0, /\]\([^)]*\)/)) print substr($0, RSTART + 2, RLENGTH - 3); exit }' "$f")
    case $url in
      */pull/[0-9]*) state=$(gh pr view "$url" --json state --jq .state 2>/dev/null) ;;
      */-/merge_requests/[0-9]*)
        host=${url#*://}; host=${host%%/*}
        path=${url#*://*/}; path=${path%%/-/merge_requests/*}
        iid=${url##*/merge_requests/}; iid=${iid%%[!0-9]*}
        enc=$(printf '%s' "$path" | sed 's|/|%2F|g')
        state=$(glab api --hostname "$host" "projects/$enc/merge_requests/$iid" 2>/dev/null | jq -r .state 2>/dev/null) ;;
      *) echo "not-checked $f: no PR link on its title line"; continue ;;
    esac
    case $state in
      MERGED | merged) "$bin/wbc" review file "$f" merged "$checkout" ;;
      CLOSED | closed | locked) "$bin/wbc" review file "$f" closed "$checkout" ;;
      OPEN | opened) ;;
      *) echo "not-checked $f: the host didn't say whether $url is open" ;;
    esac
  done
done
