#!/bin/sh
# What a PR review would post, read from its review file (file.md's shape) the same way for the walk and for the post,
# so the two never disagree; each comment's line checked against the diff first, since a host refuses a whole review
# over one line outside it.
#
# Entries, in file order (post.md's Post, step 2):
#   comment     a `## <N>.` finding with no `linked:`, `posted:`, `reply to:` or `Nothing to add:`, on its line
#   unanchored  the same, its line outside the diff: posted as a general comment, linking its place at the head
#   reply       a finding with `reply to:` (its Reply draft, to that thread), or with `posted:` and a Reply draft (to
#               its own thread, the posted URL)
# Nothing under Resolved or Withdrawn. Each body is written to ${TMPDIR:-/tmp}/review-post-<file name>/<N>.md: a
# comment's is `<!-- review:<N> -->`, `<issue|question> (<blocking|non-blocking>): <the ask>`, its context and its
# example's code block; a reply's is the marker, then the Reply draft.
# Prints one tab-separated line per entry: <N> <kind> <path> <line> <RIGHT | LEFT | -> <walked | -> <body file>
# <thread URL | ->. A line in a hunk's new side is RIGHT; one in a file the change deletes, LEFT. Any other line goes
# unanchored, even one in a removed range: a finding cites the head's lines, so there it'd be an unrelated old line.
# --json <APPROVE | REQUEST_CHANGES | COMMENT> also writes batch.json beside the bodies, GitHub's review JSON for the
# comments (replies and unanchored ones go one by one), and prints its path last.
# Exit 1, naming it: a finding whose heading or place it can't read, or a Reply draft with neither `reply to:` nor
# `posted:`, which would otherwise go out as a new comment. Exit 2: anything else.
# Usage: to-post.sh <review file> <base commit> <head commit> [--json <event>]
use="usage: to-post.sh <review file> <base commit> <head commit> [--json <APPROVE | REQUEST_CHANGES | COMMENT>]"
file=${1:?$use} base=${2:?$use} head=${3:?$use} event=
[ "${4:-}" = --json ] && { event=${5:?$use}; case $event in APPROVE | REQUEST_CHANGES | COMMENT) ;; *) echo "$use" >&2; exit 2 ;; esac; }
[ -f "$file" ] || { echo "no such review file: $file" >&2; exit 2; }
name=$(basename "$file" .md)
out=${TMPDIR:-/tmp}/review-post-$name
mkdir -p "$out" || exit 2
rm -f "$out"/*.md "$out/batch.json" "$out/manifest"
diff=$(mktemp "${TMPDIR:-/tmp}/to-post.XXXXXX") || exit 2
trap 'rm -f "$diff"' EXIT
git diff --unified=3 "$base" "$head" > "$diff" || { echo "couldn't diff $base..$head here" >&2; exit 2; }
# The PR's web URL, from the file's title line: `# [PR #12](<url>): …`.
url=$(awk '/^# \[/ { if (match($0, /\]\([^)]*\)/)) { print substr($0, RSTART + 2, RLENGTH - 3) } exit }' "$file")

awk -v out="$out" -v diff="$diff" -v url="$url" -v head="$head" '
  function trim(s) { sub(/^[ \t]+/, "", s); sub(/[ \t]+$/, "", s); return s }
  # Hunk ranges per path, from the diff: new side (context and added lines) and old side (removed lines). A deleted
  # file (+++ /dev/null) goes by its old path.
  function load(   l, path, old, a, b, n, o, m) {
    while ((getline l < diff) > 0) {
      if (l ~ /^--- /) { old = substr(l, 5); sub(/^a\//, "", old); sub(/\t.*$/, "", old); continue }
      if (l ~ /^\+\+\+ /) {
        path = substr(l, 5); sub(/\t.*$/, "", path)
        if (path == "/dev/null") { path = old; gone[path] = 1 } else sub(/^b\//, "", path)
        continue
      }
      if (l ~ /^@@ /) {
        split(l, a, " "); o = substr(a[2], 2); n = substr(a[3], 2)
        ostart = o; sub(/,.*/, "", ostart); ocount = (o ~ /,/) ? substr(o, index(o, ",") + 1) : 1
        nstart = n; sub(/,.*/, "", nstart); ncount = (n ~ /,/) ? substr(n, index(n, ",") + 1) : 1
        hunks[path] = hunks[path] " " nstart ":" (nstart + ncount - 1) ":" ostart ":" (ostart + ocount - 1)
      }
    }
  }
  function side(path, line,   h, i, r) {
    split(hunks[path], h, " ")
    for (i in h) {
      if (h[i] == "") continue
      split(h[i], r, ":")
      if (!(path in gone) && line + 0 >= r[1] + 0 && line + 0 <= r[2] + 0) return "RIGHT"
      if ((path in gone) && line + 0 >= r[3] + 0 && line + 0 <= r[4] + 0) return "LEFT"
    }
    return ""
  }
  function permalink(path, line,   base, l1, l2, frag) {
    if (url ~ /\/pull\/[0-9]+/) { base = url; sub(/\/pull\/.*/, "", base); frag = "#L" line; sub(/-/, "-L", frag); return base "/blob/" head "/" path frag }
    if (url ~ /\/-\/merge_requests\//) { base = url; sub(/\/-\/merge_requests\/.*/, "", base); return base "/-/blob/" head "/" path "#L" line }
    return path ":" line
  }
  function flush(   kind, s, body, f, p, ln, thread) {
    if (num == "") return
    if (linked || nothing) { reset(); return }
    f = out "/" num ".md"
    if (replyto != "" || (posted != "" && draft != "")) {
      if (draft == "") { reset(); return }
      thread = (replyto != "") ? replyto : posted
      printf "<!-- review:%s -->\n%s\n", num, draft > f; close(f)
      print num "\treply\t-\t-\t-\t" (walked ? "walked" : "-") "\t" f "\t" thread
      reset(); return
    }
    if (posted != "") { reset(); return }
    if (draft != "") { bad = bad "  " num ": its Reply draft needs `reply to: <thread url>`\n"; reset(); return }
    if (label == "" || place == "") { bad = bad "  " num ": its heading needs <issue|question> (<blocking|non-blocking>): <file>:<line>\n"; reset(); return }
    if (ask == "") { bad = bad "  " num ": no `The ask:` line\n"; reset(); return }
    p = place; ln = p; sub(/:[^:]*$/, "", p); sub(/^.*:/, "", ln)
    first = ln; sub(/-.*/, "", first)
    s = side(p, first)
    kind = (s == "") ? "unanchored" : "comment"
    sub(/\n+$/, "", context)
    body = "<!-- review:" num " -->\n" label ": " ask
    if (context != "") body = body "\n\n" context
    if (example != "") body = body "\n\n" example
    if (kind == "unanchored") body = body "\n\nOn [" p ":" ln "](" permalink(p, ln) ")."
    printf "%s\n", body > f; close(f)
    print num "\t" kind "\t" p "\t" first "\t" (s == "" ? "-" : s) "\t" (walked ? "walked" : "-") "\t" f "\t-"
    reset()
  }
  function reset() { num = ""; label = ""; place = ""; ask = ""; context = ""; example = ""; draft = ""; replyto = ""; posted = ""; linked = 0; nothing = 0; walked = 0; mode = "" }
  BEGIN { load(); reset() }
  /^## / {
    flush()
    if (match($0, /^## [0-9]+\. /)) {
      num = substr($0, 4, RLENGTH - 5); rest = substr($0, RLENGTH + 1)
      if (match(rest, /^(issue|question) \((blocking|non-blocking)\)/)) {
        label = substr(rest, 1, RLENGTH); place = trim(substr(rest, RLENGTH + 1)); sub(/^:[ \t]*/, "", place)
        if (place !~ /^[^ \t]+:[0-9]+(-[0-9]+)?$/) place = ""
      }
      inentries = 1; next
    }
    inentries = 0; next
  }
  num == "" { next }
  /^```/ && mode == "example" { example = (example == "" ? $0 : example "\n" $0); if (fenced) { mode = "" } fenced = !fenced; next }
  mode == "example" && fenced { example = example "\n" $0; next }
  /^Example:[ \t]*$/ { mode = "example"; fenced = 0; next }
  /^proof: / || /^possibly withdraw: / || /^resolve: / { mode = ""; next }
  /^walked: / { walked = 1; mode = ""; next }
  /^linked: / { linked = 1; mode = ""; next }
  /^reply to: / { replyto = trim(substr($0, 11)); mode = ""; next }
  /^posted: / { posted = $0; sub(/^posted: [^ ]+[ \t]*/, "", posted); if (posted == "") posted = "-"; mode = ""; next }
  /^Nothing to add: / { nothing = 1; mode = ""; next }
  /^Thread: / { mode = "thread"; next }
  /^The ask: / { ask = trim(substr($0, 10)); mode = "ask"; next }
  /^Reply draft: / { draft = trim(substr($0, 14)); mode = "draft"; next }
  /^[ \t]*$/ { if (mode == "ask") mode = "context"; else if (mode == "draft" || mode == "thread") mode = "gap"; else if (mode == "context" && context != "") context = context "\n"; next }
  mode == "ask" { ask = ask " " trim($0); next }
  mode == "draft" { draft = draft "\n" $0; next }
  mode == "context" { context = (context == "" ? $0 : context "\n" $0); next }
  END {
    flush()
    if (bad != "") { printf "findings it can\047t read:\n%s", bad > "/dev/stderr"; exit 1 }
  }
' "$file" > "$out/manifest" || exit 1
# Context collects blank-line breaks as it goes; trim the trailing ones each body may have picked up.
for f in "$out"/*.md; do
  [ -f "$f" ] || continue
  awk '{ l[NR] = $0 } END { n = NR; while (n > 0 && l[n] == "") n--; for (i = 1; i <= n; i++) print l[i] }' "$f" > "$f.tmp" && mv "$f.tmp" "$f"
done
cat "$out/manifest"
[ -n "$event" ] || exit 0
command -v jq >/dev/null 2>&1 || { echo "--json needs jq" >&2; exit 2; }
awk -F '\t' '$2 == "comment"' "$out/manifest" |
  while IFS="$(printf '\t')" read -r n kind path line s walked body thread; do
    jq -n --arg path "$path" --argjson line "$line" --arg side "$s" --rawfile body "$body" \
      '{path: $path, line: $line, side: $side, body: ($body | sub("\n$"; ""))}'
  done | jq -s --arg sha "$head" --arg event "$event" '{commit_id: $sha, event: $event, comments: .}' > "$out/batch.json" || exit 2
echo "$out/batch.json"
