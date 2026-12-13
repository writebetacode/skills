#!/bin/sh
# Prints the repos you're active in, one main checkout per line, deduplicated: the main checkouts of the folders your
# Claude Code or Antigravity CLI sessions ran in over the past <days> (default 7; temp folders skipped), plus each path
# listed under "## Related repos" in those checkouts' CLAUDE.md and CLAUDE.local.md (bin/related-repos.sh). Silently
# skips whichever sessions folder doesn't exist, failing only when neither does.
# Usage: active-repos.sh [days]
days=${1:-7}
claude_root=${CLAUDE_CONFIG_DIR:-$HOME/.claude}
claude_dir=$claude_root/projects
agy_root=${ANTIGRAVITY_CONFIG_DIR:-$HOME/.gemini/antigravity-cli}
agy_dir=$agy_root/brain
gemini_cfg=$HOME/.gemini/config
[ -d "$claude_dir" ] || [ -d "$agy_dir" ] || { echo "no sessions folder: $claude_dir or $agy_dir" >&2; exit 1; }
bin_dir=$(dirname "$0")/../../bin
vault=$("$bin_dir/vault-root.sh" 2>/dev/null) || vault=

agy_prog='
def unwrap: if type == "string" then (try fromjson catch .) else empty end;
[inputs | fromjson? | select(type == "object")] as $all
| select(any($all[]; .type == "USER_INPUT" and (.source // "USER_EXPLICIT") == "USER_EXPLICIT"))
| $all[] | select(.type == "PLANNER_RESPONSE") | .tool_calls[]? | .args | (.Path?, .Cwd?) | unwrap | strings
'

raw_paths() {
  if [ -d "$claude_dir" ]; then
    find "$claude_dir" -name '*.jsonl' -mtime "-$days" -exec grep -ho '"cwd":[[:space:]]*"[^"]*"' {} + 2>/dev/null | sort -u |
      sed 's/^/{/; s/$/}/' | jq -r '.cwd' 2>/dev/null
  fi
  if [ -d "$agy_dir" ]; then
    find "$agy_dir" -maxdepth 4 -path '*/.system_generated/logs/transcript.jsonl' -mtime "-$days" \
      -exec sh -c 'prog=$1; shift; for f do jq -nrR "$prog" "$f" 2>/dev/null; done' _ "$agy_prog" {} + | sort -u |
      while IFS= read -r p; do
        case $p in "$agy_root" | "$agy_root"/* | "$gemini_cfg" | "$gemini_cfg"/* | "$claude_root" | "$claude_root"/*) continue ;; esac
        [ -n "$vault" ] && case $p in "$vault" | "$vault"/*) continue ;; esac
        if [ -d "$p" ]; then printf '%s\n' "$p"
        elif [ -d "$(dirname "$p")" ]; then dirname "$p"
        fi
      done
  fi
}

checkouts=$(raw_paths | grep -Ev '^(/private)?/(tmp|var/folders)/' | sort -u |
  while IFS= read -r cwd; do "$bin_dir/main-checkout.sh" "$cwd" 2>/dev/null; done | sort -u)

{
  printf '%s\n' "$checkouts"
  printf '%s\n' "$checkouts" | while IFS= read -r repo; do
    [ -n "$repo" ] || continue
    "$bin_dir/related-repos.sh" "$repo" 2>/dev/null | cut -f2 |
      while IFS= read -r p; do "$bin_dir/main-checkout.sh" "$p" 2>/dev/null; done
  done
} | grep -v '^$' | sort -u
