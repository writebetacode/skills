#!/bin/sh
# Prints Claude Code user settings as they would become with fork mode off (env CLAUDE_CODE_FORK_SUBAGENT "0"), so
# skills can wait for the helpers they start: with fork mode on, an interactive session can't, and the turn a
# helper's reply starts drops steps. Reads <file>, else ${CLAUDE_CONFIG_DIR:-~/.claude}/settings.json ({} when there's
# none or it's empty). A value already there, the user's or an earlier run's, is kept, and nothing else changes.
# Exit 2: jq is missing, or the settings file isn't JSON.
# Usage: claude-settings.sh [<file>]
[ $# -le 1 ] || { echo "usage: claude-settings.sh [<file>]" >&2; exit 1; }
command -v jq >/dev/null 2>&1 || { echo "jq isn't installed: https://jqlang.org/download/" >&2; exit 2; }
settings=${1:-${CLAUDE_CONFIG_DIR:-$HOME/.claude}/settings.json}
if [ -s "$settings" ]; then cat "$settings"; else echo '{}'; fi |
  jq '.env.CLAUDE_CODE_FORK_SUBAGENT //= "0"' || { echo "$settings isn't JSON that jq can read" >&2; exit 2; }
