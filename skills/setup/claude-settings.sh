#!/bin/sh
# Prints Claude Code user settings as they would become with fork mode off (env CLAUDE_CODE_FORK_SUBAGENT "0"), so
# skills can wait for the helpers they start: with fork mode on, an interactive session can't, and the turn a
# helper's reply starts drops steps. Reads <file>, else ${CLAUDE_CONFIG_DIR:-~/.claude}/settings.json ({} when there's
# none or it's empty). A value already there, the user's or an earlier run's, is kept, and nothing else changes.
# With no status line set, says `no status line` on stderr. --statusline adds one that runs
# <config dir>/wbc-statusline.sh by its absolute path, saying `new file: <path>` on stderr while that copy isn't made:
# a plugin can't set a status line, ${CLAUDE_PLUGIN_ROOT} doesn't expand there, and the plugin's folder changes with
# each version, so the status line runs a copy. A status line already set is kept.
# --copy-statusline: copies this plugin's status line script to <config dir>/wbc-statusline.sh, unless a file is there
# (kept: once copied, it's the user's), and prints that path. `wbc-` keeps it off a statusline.sh of the user's own.
# Exit 2: jq is missing, or the settings file isn't JSON.
# Usage: claude-settings.sh [--statusline] [<file>] | claude-settings.sh --copy-statusline
use="usage: claude-settings.sh [--statusline] [<file>] | claude-settings.sh --copy-statusline"
dir=${CLAUDE_CONFIG_DIR:-$HOME/.claude}
copy=$dir/wbc-statusline.sh
if [ "$1" = --copy-statusline ]; then
  [ $# -eq 1 ] || { echo "$use" >&2; exit 1; }
  [ -e "$copy" ] || { mkdir -p "$dir" && cp "$(dirname "$0")/statusline.sh" "$copy" && chmod +x "$copy"; } || exit 1
  echo "$copy"
  exit 0
fi
line=
[ "$1" = --statusline ] && { line=1; shift; }
[ $# -le 1 ] || { echo "$use" >&2; exit 1; }
command -v jq >/dev/null 2>&1 || { echo "jq isn't installed: https://jqlang.org/download/" >&2; exit 2; }
settings=${1:-$dir/settings.json}
out=$(if [ -s "$settings" ]; then cat "$settings"; else echo '{}'; fi |
  jq --arg line "$line" --arg cmd "$copy" '
    .env.CLAUDE_CODE_FORK_SUBAGENT //= "0"
    | if $line == "" or has("statusLine") then . else
        .statusLine = {type: "command", command: $cmd, padding: 0, refreshInterval: 60} end
  ') || { echo "$settings isn't JSON that jq can read" >&2; exit 2; }
printf '%s\n' "$out"
case $(printf '%s\n' "$out" | jq -r 'if has("statusLine") then .statusLine.command // "" else "-" end') in
  -) echo "no status line" >&2 ;;
  "$copy") [ -n "$line" ] && [ ! -e "$copy" ] && echo "new file: $copy, the plugin's status line script" >&2 ;;
esac
exit 0
