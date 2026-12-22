#!/bin/sh
# Prints your Claude Code user settings (${CLAUDE_CONFIG_DIR:-~/.claude}/settings.json, {} when there's none) as they
# would become with access to your knowledge vault, so a write there doesn't prompt each time. It adds the vault's
# absolute folder to permissions.additionalDirectories, and to permissions.allow: Edit(//<that folder>/**) (the rule's
# slash, then the path's), then Bash(<wbc> vault *), which covers the vault commands and no other `wbc` one, never the
# ":*" form, which reads a * in the path literally. <wbc> is its absolute path under this plugin's root, as skills run
# it, with an installed plugin's version folder (…/plugins/cache/<marketplace>/<plugin>/<version>) as *, so an update
# needs no new rule and a fork installed under another name gets its own. The rules an older version of this plugin
# added for the scripts `wbc vault` replaced (vault-*.sh, record-dir.sh, repo-name.sh) go, since nothing runs those any
# more. An entry already there is kept where it is, and nothing else changes. A vault folder that isn't made yet gets
# the absolute path it will have.
# Exit 2: jq is missing, or the settings file isn't JSON.
# Usage: vault-access.sh <vault>
[ $# -eq 1 ] || { echo "usage: vault-access.sh <vault>" >&2; exit 1; }
# The nearest folder that's there, resolved, then the rest of the path.
case $1 in /*) p=$1 ;; "~") p=$HOME ;; "~"/*) p=$HOME/${1#"~"/} ;; *) p=$(pwd -P)/$1 ;; esac
p=${p%/}
rest=
until [ -d "$p" ]; do rest=/${p##*/}$rest; p=${p%/*}; [ -n "$p" ] || p=/; done
vault=$(cd "$p" && pwd -P)$rest
vault=${vault#/}; vault=/$vault
command -v jq >/dev/null 2>&1 || { echo "jq isn't installed: https://jqlang.org/download/" >&2; exit 2; }
settings=${CLAUDE_CONFIG_DIR:-$HOME/.claude}/settings.json
# The plugin's root as skills name it (${CLAUDE_PLUGIN_ROOT}), so links in its path are kept.
root=$(cd "$(dirname "$0")/../.." && pwd)
case $root in */plugins/cache/*/*/*) base=${root%/*}/'*' ;; *) base=$root ;; esac
if [ -s "$settings" ]; then cat "$settings"; else echo '{}'; fi |
  jq --arg dir "$vault" --arg edit "Edit(/$vault/**)" --arg bin "$base/bin/" '
    def add($k; $v): .permissions[$k] = ((.permissions[$k] // []) | if any(.[]; . == $v) then . else . + [$v] end);
    def replaced: type == "string" and startswith("Bash(" + $bin) and
      (ltrimstr("Bash(" + $bin) | test("^(vault-[a-z-]+|record-dir|repo-name)\\.sh( \\*)?\\)$"));
    (if .permissions.allow then .permissions.allow |= map(select(replaced | not)) else . end) |
    add("additionalDirectories"; $dir) | add("allow"; $edit) | add("allow"; "Bash(" + $bin + "wbc vault *)")
  ' || { echo "$settings isn't JSON that jq can read" >&2; exit 2; }
