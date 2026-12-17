#!/bin/sh
# Prints the code host of origin for the repo in the current directory: github or gitlab. With --name, origin's host
# name instead (gitlab.example.com), for a CLI's --hostname; given a remote URL, that URL's.
# Exit 2: no origin remote. Exit 1: origin exists, can't tell which host.
# Judged by origin's host name alone, since a repo's path can name the other host (gitlab.com/acme/github-sync). An SSH
# remote's host may be an alias from the SSH config, so it goes through `ssh -G`, which prints the real hostname; the
# SSH-over-443 endpoints GitHub and GitLab document (ssh.github.com, altssh.gitlab.com) map back to their web hosts.
# Usage: host.sh | host.sh --name [<remote url>]
if [ "$1" = --name ] && [ -n "$2" ]; then url=$2; else url=$(git remote get-url origin 2>/dev/null); fi
[ -n "$url" ] || { echo "no origin remote" >&2; exit 2; }
host=${url#*://}   # scheme, if any
host=${host%%/*}   # path; an scp-style remote (git@host:path) keeps its :path for now
host=${host##*@}   # user and password
host=${host%%:*}   # port, or the scp-style path
case $url in
  ssh://* | [!/]*:*) case $url in *://*) [ "${url%%://*}" = ssh ] ;; esac &&
    real=$(ssh -G "$host" 2>/dev/null | awk '$1 == "hostname" { print $2; exit }') && [ -n "$real" ] && host=$real ;;
esac
case $host in ssh.github.com) host=github.com ;; altssh.gitlab.com) host=gitlab.com ;; esac
[ "$1" = --name ] && { echo "$host"; exit 0; }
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
