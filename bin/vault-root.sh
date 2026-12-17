#!/bin/sh
# Prints the absolute folder of your knowledge vault: the "- Knowledge: <path>" line under "## Vault" in your global
# CLAUDE.md (${CLAUDE_CONFIG_DIR:-~/.claude}/CLAUDE.md), the path up to a trailing "(…)", "~" or a relative path read
# from your home folder. Exit 1, silently: no such section or line, so no vault is set. Exit 2: the path isn't a folder, said on
# stderr. --cli prints nothing and exits 0 only when the vault is set and reachable, the line's brackets say
# "command-line tool" and obsidian is on the path, else 1: the vault scripts then reach Obsidian through it.
# --app <folder> asks Obsidian about a folder, whether or not a vault is set, and prints two lines: "tool: yes" when
# obsidian vault info=path, run in that folder, prints that folder (its command-line tool answers for it as a vault),
# else "tool: no"; then "bases: on", "off" or "unknown", whether the Bases core plugin is on there, from obsidian
# plugins:enabled filter=core when the tool answers, else from the folder's .obsidian/core-plugins.json. Each obsidian
# command gets 10 seconds, since a question Obsidian asks in its window would hold it. A folder that isn't there:
# "tool: no" and "bases: unknown".
# Usage: vault-root.sh [--cli | --app <folder>]
if [ "$1" = --app ]; then
  [ -n "$2" ] || { echo "usage: vault-root.sh [--cli | --app <folder>]" >&2; exit 1; }
  dir=$(cd "$2" 2>/dev/null && pwd -P) || { printf 'tool: no\nbases: unknown\n'; exit 0; }
  # obsidian <args> in the folder, its output in $out, given 10 seconds (TERM, then KILL if it ignores a plain kill);
  # fails on a failing exit, a timeout or an "Error:" line, since the tool exits 0 when a command fails.
  out=
  ob() {
    out=
    tmp=$(mktemp "${TMPDIR:-/tmp}/wbc.XXXXXX") || return 1
    (cd "$dir" && exec obsidian "$@") </dev/null >"$tmp" 2>&1 &
    pid=$! n=0
    while kill -0 "$pid" 2>/dev/null; do
      if [ "$n" -ge 100 ]; then
        {
          kill "$pid"
          k=0; while [ "$k" -lt 5 ] && kill -0 "$pid"; do sleep 0.1; k=$((k + 1)); done
          kill -0 "$pid" && kill -9 "$pid"
          wait "$pid"
        } 2>/dev/null
        rm -f "$tmp"; return 1
      fi
      sleep 0.1; n=$((n + 1))
    done
    wait "$pid"; st=$?
    out=$(cat "$tmp"); rm -f "$tmp"
    [ "$st" -eq 0 ] && ! printf '%s\n' "$out" | grep -q '^Error:'
  }
  tool=no
  if command -v obsidian >/dev/null 2>&1 && ob vault info=path; then
    # The first line that's a path: a warning may come first.
    p=$(printf '%s\n' "$out" | tr -d '\r' | awk '/^\// { sub(/[ \t]+$/, ""); print; exit }')
    [ -n "$p" ] && [ "$(cd "$p" 2>/dev/null && pwd -P)" = "$dir" ] && tool=yes
  fi
  bases=unknown
  if [ "$tool" = yes ] && ob plugins:enabled filter=core && [ -n "$out" ]; then
    # A plugin a line, tab-separated, its id first.
    if printf '%s\n' "$out" | awk -F '\t' 'tolower($1) == "bases" { f = 1 } END { exit !f }'; then bases=on; else bases=off; fi
  elif [ -f "$dir/.obsidian/core-plugins.json" ]; then
    # {"bases": true, …}, or a list of the plugins that are on: ["bases", …].
    j=$(tr -d '\n\r' < "$dir/.obsidian/core-plugins.json")
    if printf '%s\n' "$j" | grep -q '"bases"[[:space:]]*:[[:space:]]*true'; then bases=on
    elif printf '%s\n' "$j" | grep -q '"bases"[[:space:]]*:[[:space:]]*false'; then bases=off
    elif printf '%s\n' "$j" | grep -q '^[[:space:]]*\['; then
      if printf '%s\n' "$j" | grep -q '"bases"'; then bases=on; else bases=off; fi
    fi
  fi
  printf 'tool: %s\nbases: %s\n' "$tool" "$bases"
  exit 0
fi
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
