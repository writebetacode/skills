#!/bin/sh
# Lists the notes in your knowledge vault (vault-root.sh) for the names asked about, case aside: those whose name or
# aliases hold a name, then those whose repos, tickets or about properties do, then up to 20 whose text does, a folder
# record counting its working files' or docs' names and text as its own. Hubs (repo, feature, topic, person) come first, then
# the rest, each in that order and newest first within it. With no name, every note that fits.
# --type, --status and --day narrow it: a property equal to that kind or status, or a day property holding that date.
# One line per note, tab-separated: its path, type, status, verified (else updated). The guide and anything that isn't
# a note (vault-files.sh says which) are skipped. Exit 2: no vault set, or it can't be reached.
# Usage: vault-find.sh [--type <kind>] [--status <status>] [--day <YYYY-MM-DD>] [<name>...]
use="usage: vault-find.sh [--type <kind>] [--status <status>] [--day <YYYY-MM-DD>] [<name>...]"
type= status= day=
while [ $# -gt 0 ]; do
  case $1 in
    --type | --status | --day) [ $# -ge 2 ] || { echo "$use" >&2; exit 1; } ;;
  esac
  case $1 in
    --type) type=$2; shift 2 ;;
    --status) status=$2; shift 2 ;;
    --day) day=$2; shift 2 ;;
    --) shift; break ;;
    -*) echo "$use" >&2; exit 1 ;;
    *) break ;;
  esac
done
vault=$("$(dirname "$0")/vault-root.sh")
case $? in 0) ;; 1) echo "no knowledge vault set: '## Vault' in your global CLAUDE.md names none" >&2; exit 2 ;; *) exit 2 ;; esac
names=$(for n in "$@"; do printf '%s\n' "$n"; done)
tab=$(printf '\t')
"$(dirname "$0")/vault-files.sh" |
  NAMES=$names TYPE=$type STATUS=$status DAY=$day GUIDE="$vault/Vault guide.md" awk -F "$tab" '
    function unq(v) { sub(/^[ \t]+/, "", v); sub(/[ \t]+$/, "", v); if (v ~ /^".*"$/ || v ~ /^\047.*\047$/) v = substr(v, 2, length(v) - 2); return v }
    function put(k, v) { v = unq(v); if (v == "" || v == "[]") return
      if (v ~ /^\[.*\]$/) v = substr(v, 2, length(v) - 2)
      p[k] = (k in p) ? p[k] "|" v : v }
    # Reads the note f: its properties into p[], its text after them into text.
    function read(f,   line, n0, fm, key, v) {
      split("", p); text = ""; fm = 0; key = ""; n0 = 0
      while ((getline line < f) > 0) {
        if (++n0 == 1 && line == "---") { fm = 1; continue }
        if (fm && line == "---") { fm = 0; continue }
        if (fm) {
          if (line ~ /^[A-Za-z_][A-Za-z0-9_-]*:/) { key = substr(line, 1, index(line, ":") - 1); put(key, substr(line, index(line, ":") + 1)) }
          else if (line ~ /^[ \t]*- /) { v = line; sub(/^[ \t]*- /, "", v); put(key, v) }
          continue
        }
        text = text "\n" line
      }
      close(f)
    }
    function base(f) { sub(/.*\//, "", f); sub(/\.md$/, "", f); return f }
    # Whether s holds any name asked about.
    function has(s,   i) { s = tolower(s); for (i = 1; i <= nn; i++) if (index(s, name[i])) return 1; return 0 }
    BEGIN { nn = split(tolower(ENVIRON["NAMES"]), name, "\n") }
    $2 == ENVIRON["GUIDE"] { next }
    $1 == "work" || $1 == "doc" { if (nn && !($4 in hit)) { read($2); if (has(base($2)) || has(text)) hit[$4] = 1 } next }
    $1 != "note" { next }
    { read($2)
      if (ENVIRON["TYPE"] != "" && p["type"] != ENVIRON["TYPE"]) next
      if (ENVIRON["STATUS"] != "" && p["status"] != ENVIRON["STATUS"]) next
      if (ENVIRON["DAY"] != "" && !index(p["day"], ENVIRON["DAY"])) next
      t = !nn ? 0 : has(base($2)) || has(p["aliases"]) ? 1 : has(p["repos"] "|" p["tickets"] "|" p["about"]) ? 2 : has(text) ? 3 : 9
      m++; path[m] = $2; tier[m] = t; ty[m] = p["type"]; st[m] = p["status"]
      hub[m] = (p["type"] ~ /^(repo|feature|topic|person)$/) ? 0 : 1
      when[m] = ("updated" in p) ? p["updated"] : p["created"]
      ver[m] = ("verified" in p) ? p["verified"] : p["updated"] }
    END {
      for (i = 1; i <= m; i++) {
        if (tier[i] == 9 && (path[i] in hit)) tier[i] = 3
        if (tier[i] != 9) printf "%d\t%d\t%s\t%s\t%s\t%s\t%s\n", hub[i], tier[i], when[i], path[i], ty[i], st[i], ver[i]
      }
    }' |
  sort -t "$tab" -k1,1n -k2,2n -k3,3r |
  awk -F "$tab" '$2 == 3 && ++text > 20 { next } { print $4 "\t" $5 "\t" $6 "\t" $7 }'
