#!/bin/sh
# Prints the code host of origin for the repo in the current directory: github or gitlab.
# Exit 2: no origin remote. Exit 1: origin exists, can't tell which host.
# Judged by origin's host name alone, since a repo's path can name the other host (gitlab.com/acme/github-sync).
url=$(git remote get-url origin 2>/dev/null)
[ -n "$url" ] || { echo "no origin remote" >&2; exit 2; }
host=${url#*://}   # scheme, if any
host=${host%%/*}   # path; an scp-style remote (git@host:path) keeps its :path for now
host=${host##*@}   # user and password
host=${host%%:*}   # port, or the scp-style path
case $host in
  *github*) echo github; exit 0 ;;
  *gitlab*) echo gitlab; exit 0 ;;
esac
gh repo view > /dev/null 2>&1 && gh=1
glab repo view > /dev/null 2>&1 && gl=1
if [ -n "$gh" ] && [ -z "$gl" ]; then echo github
elif [ -n "$gl" ] && [ -z "$gh" ]; then echo gitlab
else echo "can't tell whether origin is on GitHub or GitLab: ask the user" >&2; exit 1
fi
