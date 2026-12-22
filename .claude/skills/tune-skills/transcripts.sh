#!/usr/bin/env bash
# Prints every Claude Code or Antigravity CLI session of the past <days> (default 14), oldest first, as a compact
# transcript, for the tune-skills audit: a heading (start, folder, branch or model, file), then each of the user's
# prompts as `USER: …` (clipped to 600 characters; a slash command as its name and arguments; a message typed while
# Claude worked, which Claude Code stores as a queued command, counts), each reply as `CLAUDE: …` or `MODEL: …`
# (clipped to 1,200) and, under it, what that turn ran as `TOOLS: …` (a Skill by name, an Agent/subagent by type and
# description/role, Bash/run_command by its first 160 characters, file tools by path, the rest by name). Silently skips
# whichever sessions folder doesn't exist, failing only when neither does. Skips subagent transcripts, meta and
# tool-result messages, compaction summaries, system reminders, task notifications, the output of `!` commands,
# sessions with no prompt of the user's, and sessions run only in temp folders.
# With no days given: 14, or the days since the last tune when that's longer (the newest <date>-tune-* folder in
# `wbc vault records plan`'s completed/). The first line says how far back it went.
# Usage: transcripts.sh [days]
set -euo pipefail
days=${1:-}
claude_root=${CLAUDE_CONFIG_DIR:-$HOME/.claude}
claude_dir=$claude_root/projects
agy_root=${ANTIGRAVITY_CONFIG_DIR:-$HOME/.gemini/antigravity-cli}
agy_dir=$agy_root/brain
gemini_cfg=$HOME/.gemini/config
[ -d "$claude_dir" ] || [ -d "$agy_dir" ] || { echo "no sessions folder: $claude_dir or $agy_dir" >&2; exit 1; }
bin_dir=$(dirname "$0")/../../../bin
vault=$("$bin_dir/wbc" vault root 2>/dev/null) || vault=
if [ -z "$days" ]; then
  days=14 why="the default"
  plans=$("$bin_dir/wbc" vault records plan 2>/dev/null) || plans=
  last=$( { [ -n "$plans" ] && ls "$plans/completed" 2>/dev/null || true; } | sed -n 's/^\([0-9]\{4\}-[0-9][0-9]-[0-9][0-9]\)-tune-.*/\1/p' | sort | tail -1)
  if [ -n "$last" ]; then
    # BSD date, else GNU date.
    then_s=$(date -j -f %Y-%m-%d "$last" +%s 2>/dev/null || date -d "$last" +%s)
    since=$(( ($(date +%s) - then_s) / 86400 + 1 ))
    if [ "$since" -gt 14 ]; then days=$since why="since the last tune, $last"; else why="the last tune, $last, is closer"; fi
  fi
  echo "# Sessions of the past $days days ($why)"
else
  echo "# Sessions of the past $days days (as asked)"
fi

claude_prog='
def local($f): sub("\\.[0-9]+Z$"; "Z") | (try (fromdate | strflocaltime($f)) catch "");
def clip($n): gsub("\\s+"; " ") | if length > $n then .[0:$n] + "…" else . end;
def text: if type == "string" then . else ([.[]? | select(.type? == "text") | .text] | join(" ")) end;
def command: if test("<command-name>") then
    (capture("<command-name>(?<n>[^<]*)</command-name>").n) + " " + ((capture("<command-args>(?<a>[^<]*)</command-args>").a) // "")
  else . end;
def tools: [.[]? | select(.type? == "tool_use") | .name + (
    if .name == "Skill" then "(" + (.input.skill // "") + ")"
    elif .name == "Agent" or .name == "Task" then "(" + (.input.subagent_type // "default") + ": " + (.input.description // "") + ")"
    elif .name == "Bash" then "(" + ((.input.command // "") | clip(160)) + ")"
    else "" end)] | join(" | ");
[inputs | fromjson? | select(type == "object" and .isSidechain != true)] as $all
| ($all | map(select(.cwd)) | last // {}) as $m
| select(($m.cwd // "") | test("^(/private)?/(tmp|var/folders)/") | not)
| [ $all[] | select(.type == "user" or .type == "assistant" or .type == "attachment")
    | if .type == "attachment" then
        select(.attachment.type? == "queued_command" and (.attachment.origin.kind? // "human") == "human")
        | .attachment.prompt | text | clip(600) | select(length > 0) | "USER: " + .
      elif .type == "user" then
        select(.isMeta != true and .isCompactSummary != true
          and ([.message.content | arrays | .[] | select(.type? == "tool_result")] | length) == 0)
        | .message.content | text
        | select(test("^\\s*<(local-command|system-reminder|task-notification|user-prompt-submit-hook|bash-stdout|bash-stderr)") | not)
        | command | clip(600) | select(length > 0) | "USER: " + .
      else
        (.message.content | text | clip(1200)) as $t
        | ((.message.content | arrays | tools) // "") as $k
        | (if ($t | length) > 0 then "CLAUDE: " + $t else empty end),
          (if ($k | length) > 0 then "  TOOLS: " + $k else empty end)
      end ] as $lines
| select(any($lines[]; startswith("USER: ")))
| ([$all[] | .timestamp // empty] | first // "") as $start
| "\($start)\t" + (["## \($start | local("%Y-%m-%d %H:%M")) \($m.cwd // "?") (\($m.gitBranch // "no branch")) \($f)"]
    + $lines + [""] | join("\u001f"))
'

agy_prog='
def local($f): sub("\\.[0-9]+Z$"; "Z") | (try (fromdate | strflocaltime($f)) catch "");
def clip($n): gsub("\\s+"; " ") | if length > $n then .[0:$n] + "…" else . end;
def unwrap: if type == "string" then (try fromjson catch .) else empty end;
def req: if test("<USER_REQUEST>") then (sub("(?s).*<USER_REQUEST>\\s*"; "") | sub("(?s)\\s*</USER_REQUEST>.*"; "")) else . end;
def under($d): $d != "" and (. == $d or startswith($d + "/"));
def tools: [.[]? | .name + (
    if .name == "run_command" then "(" + ((.args.CommandLine? | unwrap // "") | clip(160)) + ")"
    elif .name == "read_file" or .name == "write_file" or .name == "edit_file" then "(" + ((.args.Path? | unwrap // "") | clip(160)) + ")"
    elif .name == "invoke_subagent" then "(" + ((.args.TypeName? | unwrap // "default") + ": " + (.args.Role? | unwrap // "")) + ")"
    else "" end)] | join(" | ");
[inputs | fromjson? | select(type == "object")] as $all
| ([$all[] | select(.type == "PLANNER_RESPONSE") | .tool_calls[]? | .args | (.Path?, .Cwd?) | unwrap | strings]) as $all_paths
| (any($all_paths[]; under($vault))) as $touched_vault
| ($all_paths | map(select((under($agy_root) or under($gemini_cfg) or under($claude_root) or under($vault)) | not))) as $raw_paths
| ($raw_paths | map(select(test("^(/private)?/(tmp|var/folders)/") | not)) | unique) as $paths
| select($touched_vault or ($raw_paths | length) == 0 or ($paths | length) > 0)
| [ $all[] | select(.type == "USER_INPUT" or .type == "PLANNER_RESPONSE")
    | if .type == "USER_INPUT" then
        select((.source // "USER_EXPLICIT") == "USER_EXPLICIT")
        | (.content // "") | req | clip(600) | select(length > 0) | "USER: " + .
      else
        (if (.content | type == "string") then (.content | clip(1200)) else "" end) as $t
        | ((.tool_calls | arrays | tools) // "") as $k
        | (if ($t | length) > 0 then "MODEL: " + $t else empty end),
          (if ($k | length) > 0 then "  TOOLS: " + $k else empty end)
      end ] as $lines
| select(any($lines[]; startswith("USER: ")))
| ([$all[] | select(.type == "PLANNER_RESPONSE") | .model | strings] | last // "antigravity") as $model
| ([$all[] | .created_at // empty] | first // "") as $start
| (if $touched_vault then $vault else "?" end) as $fallback
| "\($start)\u001c\($fallback)\u001c\($paths | join("\u001e"))\u001c" + (["## \($start | local("%Y-%m-%d %H:%M")) __CWD__ (\($model)) \($f)"]
    + $lines + [""] | join("\u001f"))
'

resolve_agy_cwd() {
  local fallback=$1 plist=$2 first_dir="" p dir repo
  [ -n "$plist" ] || { printf '%s' "$fallback"; return; }
  while IFS= read -r p; do
    [ -n "$p" ] || continue
    if [ -d "$p" ]; then dir=$p
    elif [ -d "$(dirname "$p")" ]; then dir=$(dirname "$p")
    else continue
    fi
    [ -n "$first_dir" ] || first_dir=$dir
    if repo=$("$bin_dir/wbc" repo main "$dir" 2>/dev/null); then
      printf '%s' "$repo"
      return
    fi
  done < <(printf '%s\n' "$plist" | tr '\036' '\n')
  printf '%s' "${first_dir:-$fallback}"
}

# One line per session (start, then its block with \x1f for newlines) so sessions sort by start time.
{
  if [ -d "$claude_dir" ]; then
    find "$claude_dir" -name '*.jsonl' -mtime "-$days" -print0 | while IFS= read -r -d '' f; do
      jq -nrR --arg f "$f" "$claude_prog" "$f" || echo "(couldn't read $f)" >&2
    done
  fi
  if [ -d "$agy_dir" ]; then
    find "$agy_dir" -maxdepth 4 -path '*/.system_generated/logs/transcript.jsonl' -mtime "-$days" -print0 |
      while IFS= read -r -d '' f; do
        while IFS=$'\034' read -r start fallback plist block; do
          [ -n "$start" ] || continue
          cwd=$(resolve_agy_cwd "$fallback" "$plist")
          printf '%s\t%s\n' "$start" "${block/__CWD__/$cwd}"
        done < <(jq -nrR --arg f "$f" --arg agy_root "$agy_root" --arg gemini_cfg "$gemini_cfg" --arg claude_root "$claude_root" --arg vault "$vault" "$agy_prog" "$f" || echo "(couldn't read $f)" >&2)
      done
  fi
} | sort | cut -f2- | tr '\037' '\n'
