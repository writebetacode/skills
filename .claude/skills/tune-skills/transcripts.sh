#!/usr/bin/env bash
# Prints every Claude Code session of the past <days> (default 14), oldest first, as a compact transcript, for the
# tune-skills audit: a heading (start, folder, branch, file), then each of the user's prompts as `USER: …` (clipped to
# 600 characters; a slash command as its name and arguments; a message typed while Claude worked, which Claude Code
# stores as a queued command, counts), each of Claude's replies as `CLAUDE: …` (clipped to 1,200) and, under it, what
# that turn ran as `TOOLS: …` (a Skill by name, an Agent by type and description, Bash by its first 160 characters, the
# rest by name). Skips subagent transcripts, meta and tool-result messages, compaction summaries, system reminders, task
# notifications, the output of `!` commands, sessions with no prompt of the user's, and sessions run in temp folders.
# Usage: transcripts.sh [days]
set -euo pipefail
days=${1:-14}
dir=${CLAUDE_CONFIG_DIR:-$HOME/.claude}/projects
[ -d "$dir" ] || { echo "no sessions folder: $dir" >&2; exit 1; }

prog='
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
# One line per session (start, then its block with \x1f for newlines) so sessions sort by start time.
find "$dir" -name '*.jsonl' -mtime "-$days" -print0 | while IFS= read -r -d '' f; do
  jq -nrR --arg f "$f" "$prog" "$f" || echo "(couldn't read $f)" >&2
done | sort | cut -f2- | tr '\037' '\n'
