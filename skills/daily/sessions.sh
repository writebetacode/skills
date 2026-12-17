#!/usr/bin/env bash
# Prints each Claude Code or Antigravity CLI session active on a local day: start time, folder, branch or model, title,
# PRs, the skills run, the user's prompts and the last reply that day; then the commits you authored that day in each
# repo those sessions ran in, your active repos (active-repos.sh) and the current checkout, even on days with no
# recorded sessions. Silently skips whichever sessions folder doesn't exist, failing only when neither does. Skips
# subagent transcripts, sessions run only in temp dirs, and daily's own runs: a session that ran daily (as a skill or
# a /<plugin>:daily command) and no other skill but vault and voice, which daily calls itself.
# --any prints nothing: exit 0 when there's a session or commit that day, else 3.
# Usage: sessions.sh [--any] [YYYY-MM-DD]   (default: today).
set -euo pipefail
any=
[ "${1:-}" = --any ] && { any=1; shift; }
day=${1:-$(date +%F)}
claude_root=${CLAUDE_CONFIG_DIR:-$HOME/.claude}
claude_dir=$claude_root/projects
agy_root=${ANTIGRAVITY_CONFIG_DIR:-$HOME/.gemini/antigravity-cli}
agy_dir=$agy_root/brain
gemini_cfg=$HOME/.gemini/config
[ -d "$claude_dir" ] || [ -d "$agy_dir" ] || { echo "no sessions folder: $claude_dir or $agy_dir" >&2; exit 1; }
script_dir=$(dirname "$0")
bin_dir=$script_dir/../../bin
vault=$("$bin_dir/vault-root.sh" 2>/dev/null) || vault=

claude_prog='
def local($f): sub("\\.[0-9]+Z$"; "Z") | (try (fromdate | strflocaltime($f)) catch "");
def clip($n): gsub("\\s+"; " ") | if length > $n then .[0:$n] + "…" else . end;
def text: if type == "string" then . else ([.[]? | select(.type? == "text") | .text] | join(" ")) end;
def command: if test("<command-name>") then
    (capture("<command-name>(?<n>[^<]*)</command-name>").n) + " " + ((capture("<command-args>(?<a>[^<]*)</command-args>").a) // "")
  else . end;
def daily_only($runs): ($runs | map(sub("^.*:"; ""))) as $r | ($r | index("daily")) != null and all($r[]; . == "daily" or . == "vault" or . == "voice");
[inputs | fromjson? | select(type == "object")] as $all
| ($all | map(select(.isSidechain != true and ((.timestamp // "") | local("%Y-%m-%d")) == $d))) as $today
| ($today | map(
      if .type == "attachment" then
        select(.attachment.type? == "queued_command" and (.attachment.origin.kind? // "human") == "human")
        | .attachment.prompt | text
      else
        select(.type == "user" and .isMeta != true and .isCompactSummary != true
          and ([.message.content | arrays | .[] | select(.type? == "tool_result")] | length) == 0)
        | .message.content | text
        | select(test("^\\s*<(local-command|system-reminder|task-notification|user-prompt-submit-hook|bash-stdout|bash-stderr)") | not)
        | command
      end
      | clip(300) | select(length > 0))) as $prompts
| select($prompts | length > 0)
| ($today | map(select(.cwd)) | last // {}) as $m
| select(($m.cwd // "") | test("^(/private)?/(tmp|var/folders)/") | not)
| ([$all[] | select(.type == "ai-title") | .aiTitle] | last // "") as $title
| ([$today[] | select(.type == "pr-link") | .prUrl] | unique) as $prs
| ([$today[] | select(.type == "assistant") | .message.content | arrays | .[]
    | select(.type? == "tool_use" and .name == "Skill") | .input.skill | strings] | unique) as $skills
| select(daily_only($skills + [$prompts[] | capture("^/(?<s>[^ /]+:[^ ]+|daily)( |$)").s]) | not)
| ([$today[] | select(.type == "assistant") | .message.content | text | select(length > 0)] | last // "" | clip(400)) as $last
| ($today[0].timestamp | local("%H:%M")) as $start
| [ "## \($start) \($m.cwd // "?") (\($m.gitBranch // "no branch"))\(if $title != "" then " · " + $title else "" end)",
    (if ($prs | length) > 0 then "PRs: " + ($prs | join(" ")) else empty end),
    (if ($skills | length) > 0 then "Skills: " + ($skills | join(", ")) else empty end),
    ($prompts[:40][] | "> " + .),
    "Last reply: \($last)",
    "" ]
| "\($start)\t\($m.cwd // "")\t\(join("\u001f"))"
'

agy_prog='
def local($f): sub("\\.[0-9]+Z$"; "Z") | (try (fromdate | strflocaltime($f)) catch "");
def clip($n): gsub("\\s+"; " ") | if length > $n then .[0:$n] + "…" else . end;
def unwrap: if type == "string" then (try fromjson catch .) else empty end;
def req: if test("<USER_REQUEST>") then (sub("(?s).*<USER_REQUEST>\\s*"; "") | sub("(?s)\\s*</USER_REQUEST>.*"; "")) else . end;
def under($d): $d != "" and (. == $d or startswith($d + "/"));
def daily_only($runs): ($runs | map(sub("^.*:"; ""))) as $r | ($r | index("daily")) != null and all($r[]; . == "daily" or . == "vault" or . == "voice");
def is_skill_path:
  under($gemini_cfg + "/plugins") or under($agy_root + "/builtin/skills")
  or under($claude_root + "/plugins") or under($claude_root + "/skills")
  or test("/\\.claude/skills/");
[inputs | fromjson? | select(type == "object")] as $all
| ($all | map(select(((.created_at // "") | local("%Y-%m-%d")) == $d))) as $today
| ($today | map(select(.type == "USER_INPUT" and (.source // "USER_EXPLICIT") == "USER_EXPLICIT")
    | (.content // "") | req | clip(300) | select(length > 0))) as $prompts
| select($prompts | length > 0)
| ([$today[] | select(.type == "PLANNER_RESPONSE") | .tool_calls[]? | .args | (.Path?, .Cwd?) | unwrap | strings]) as $all_paths
| (any($all_paths[]; under($vault))) as $touched_vault
| ($all_paths | map(select((under($agy_root) or under($gemini_cfg) or under($claude_root) or under($vault)) | not))) as $raw_paths
| ($raw_paths | map(select(test("^(/private)?/(tmp|var/folders)/") | not)) | unique) as $paths
| select($touched_vault or ($raw_paths | length) == 0 or ($paths | length) > 0)
| ([$today[] | select(.type == "PLANNER_RESPONSE") | .tool_calls[]? | select(.name == "read_file") | .args.Path? | unwrap | strings
    | select(is_skill_path) | capture("/skills/(?<s>[^/]+)/SKILL\\.md$").s] | unique) as $skills
| select(daily_only($skills) | not)
| ([$today[] | select(.type == "PLANNER_RESPONSE" and (.content | type == "string") and (.content | length) > 0) | .content]
    | last // "" | clip(400)) as $last
| ([$today[] | select(.type == "PLANNER_RESPONSE") | .model | strings] | last // "antigravity") as $model
| ($today[0].created_at | local("%H:%M")) as $start
| (if $touched_vault then $vault else "?" end) as $fallback
| [ "## \($start) __CWD__ (\($model))",
    (if ($skills | length) > 0 then "Skills: " + ($skills | join(", ")) else empty end),
    ($prompts[:40][] | "> " + .),
    "Last reply: \($last)",
    "" ]
| "\($start)\u001c\($fallback)\u001c\($paths | join("\u001e"))\u001c\(join("\u001f"))"
'

resolve_agy_line() {
  local start=$1 fallback=$2 plist=$3 block=$4
  local first_repo="" first_dir="" repos="" p dir repo
  if [ -n "$plist" ]; then
    while IFS= read -r p; do
      [ -n "$p" ] || continue
      if [ -d "$p" ]; then dir=$p
      elif [ -d "$(dirname "$p")" ]; then dir=$(dirname "$p")
      else continue
      fi
      [ -n "$first_dir" ] || first_dir=$dir
      if repo=$("$bin_dir/main-checkout.sh" "$dir" 2>/dev/null); then
        [ -n "$first_repo" ] || first_repo=$repo
        repos=${repos:+$repos$'\036'}$repo
      fi
    done < <(printf '%s\n' "$plist" | tr '\036' '\n')
  fi
  local label=${first_repo:-${first_dir:-$fallback}}
  block=${block/__CWD__/$label}
  printf '%s\t%s\t%s\n' "$start" "${repos:-$first_dir}" "$block"
}

# One line per session (start, folder(s), block with \x1f for its newlines) so sessions sort by start time.
lines=$({
  if [ -d "$claude_dir" ]; then
    find "$claude_dir" -name '*.jsonl' -newermt "$day" -print0 | while IFS= read -r -d '' f; do
      jq -nrR --arg d "$day" "$claude_prog" "$f" || echo "(couldn't read $f)" >&2
    done
  fi
  if [ -d "$agy_dir" ]; then
    find "$agy_dir" -maxdepth 4 -path '*/.system_generated/logs/transcript.jsonl' -newermt "$day" -print0 |
      while IFS= read -r -d '' f; do
        while IFS=$'\034' read -r start fallback plist block; do
          [ -n "$start" ] || continue
          resolve_agy_line "$start" "$fallback" "$plist" "$block"
        done < <(jq -nrR --arg d "$day" --arg agy_root "$agy_root" --arg gemini_cfg "$gemini_cfg" --arg claude_root "$claude_root" --arg vault "$vault" "$agy_prog" "$f" || echo "(couldn't read $f)" >&2)
      done
  fi
} | sort)

# `if`, not `&&`: under set -e a folder outside git would end the loop early, and a repo with no commits that day would
# fail the script. Author date, not commit date: a rebase recommits older work with today's commit date.
commits() {
{
  if [ -n "$lines" ]; then
    printf '%s\n' "$lines" | cut -f2 | tr '\036' '\n'
  fi
  "$script_dir/active-repos.sh" 7 2>/dev/null || true
  "$bin_dir/main-checkout.sh" . 2>/dev/null || true
} | while IFS= read -r cwd; do
  if [ -n "$cwd" ] && [ -d "$cwd" ]; then "$bin_dir/main-checkout.sh" "$cwd" 2>/dev/null || true; fi
done | sort -u | while IFS= read -r repo; do
  email=$(git -C "$repo" config user.email) || continue
  log=$(git -C "$repo" log --all --since="$day 00:00:00" --author="$email" --date=format-local:%F --format='%ad %h %s' |
    awk -v d="$day" '$1 == d { sub(/^[^ ]+ /, ""); print }' | sort -u -k2) || continue
  if [ -n "$log" ]; then printf '## %s\n%s\n\n' "$repo" "$log"; fi
done
}

if [ -n "$any" ]; then
  [ -n "$lines" ] || [ -n "$(commits)" ] || exit 3
  exit 0
fi

if [ -n "$lines" ]; then
  printf '%s\n' "$lines" | cut -f3- | tr '\037' '\n'
else
  printf 'No sessions on %s.\n\n' "$day"
fi

echo "# Commits on $day"
commits
