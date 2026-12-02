#!/bin/sh
# Prints the absolute folder of your knowledge vault: the "- Knowledge: <path>" line under "## Vault" in your global
# CLAUDE.md (${CLAUDE_CONFIG_DIR:-~/.claude}/CLAUDE.md), the path up to a trailing "(…)", "~" or a relative path read
# from your home folder. Exit 1, silently: no such section or line, so no vault is set. Exit 2: the path isn't a folder, said on
# stderr. --cli prints nothing and exits 0 only when the vault is set and reachable, the line's brackets say
# "command-line tool" and obsidian is on the path, else 1: the vault scripts then reach Obsidian through it.
# Usage: vault-root.sh [--cli]
cli=
[ "$1" = --cli ] && cli=1
conf=${CLAUDE_CONFIG_DIR:-$HOME/.claude}/CLAUDE.md
line=$(awk '/^## /{on = ($0 ~ /^## Vault[[:space:]]*$/); next}
  on && /^- Knowledge:/ { sub(/^- Knowledge:[[:space:]]*/, ""); sub(/[[:space:]]+$/, ""); print; exit }' "$conf" 2>/dev/null)
[ -n "$line" ] || exit 1
path=$(printf '%s\n' "$line" | sed 's/[[:space:]]*([^()]*)$//')
case $path in "~") path=$HOME ;; "~"/*) path=$HOME/${path#"~"/} ;; /*) ;; *) path=$HOME/$path ;; esac
dir=$(cd "$path" 2>/dev/null && pwd -P) || { [ -n "$cli" ] && exit 1; echo "the knowledge vault $path, named in $conf, isn't a folder that can be reached" >&2; exit 2; }
if [ -n "$cli" ]; then
  case $line in *"("*"command-line tool"*")") command -v obsidian >/dev/null 2>&1 && exit 0 ;; esac
  exit 1
fi
echo "$dir"
