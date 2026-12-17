#!/bin/sh
# The ticket a branch name carries, so every skill reads the same one: printed as `ABC-123` or `#123`.
# Looked for only at the name's start, or right after its type (the part before the first `/`):
#   2–10 letters, a dash and digits → that key, uppercased: feat/abc-123-login → ABC-123, fix/login-142 → LOGIN-142
#     (10 letters is Jira's limit, and five-letter keys are common, so fix/http-500-retries reads as HTTP-500 too);
#   digits, then a dash or the name's end → #<digits>: feat/123-login → #123;
#   a conventional-commit type, a dash and digits → #<digits>, the type never read as a key: feat-123 → #123.
# Each match must end the name or be followed by `-`, `_` or `/`, so renovate/lodash-4.x carries none.
# Exit 1, printing nothing: no ticket (fix/login-timeout, main). Exit 2: no branch given and none checked out.
# Usage: branch-ticket.sh [<branch>]   (default: the current branch)
name=${1:-$(git branch --show-current 2>/dev/null)}
[ -n "$name" ] || { echo "no branch given, and none checked out" >&2; exit 2; }
types='feat|fix|chore|docs|refactor|test|tests|perf|build|ci|style|revert'
ticket() {
  printf '%s\n' "$1" | awk -v types="^($types)\$" '
    {
      if (match($0, /^[A-Za-z]+-[0-9]+([-_\/]|$)/)) {
        word = $0; sub(/-.*/, "", word); num = substr($0, length(word) + 2); sub(/[^0-9].*/, "", num)
        if (tolower(word) ~ types) { print "#" num; exit 0 }
        if (length(word) >= 2 && length(word) <= 10) { print toupper(word) "-" num; exit 0 }
        exit 1
      }
      if (match($0, /^[0-9]+(-|$)/)) { num = $0; sub(/[^0-9].*/, "", num); print "#" num; exit 0 }
      exit 1
    }'
}
ticket "$name" && exit 0
case $name in */*) ticket "${name#*/}" && exit 0 ;; esac
exit 1
