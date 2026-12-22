#!/bin/sh
# Checks notes in your knowledge vault (vault-root.sh). Paths print from the vault's root.
#   vault-check.sh <note>   "unresolved <link>" for each link in its text or properties that leads nowhere, and
#                           "no-hub" when a record or to-do links to no hub (repo, feature, topic, person); a link to
#                           an idea counts as one, and an idea itself needs none, in a vault with its own
#                           templates/idea.md, where setup turned ideas on. A file that isn't a note (vault-files.sh
#                           says which) is never read, so nothing can be said of its links: exit 1, saying what it is.
#   vault-check.sh          What a tidy looks for, across the vault, a line each:
#                           unresolved <note> <link>; orphan <note> (nothing links to it and it links to nothing, so it
#                           sits alone in the graph; day notes and the guide aside); duplicate <a> <b> (two hubs whose
#                           names or aliases match, case, punctuation and a plural s aside); tag <a> <b> (tags equal but
#                           for case, - and _); stale <hub> <verified|never> (a hub verified over 90 days ago, or never).
#                           A hub a tidy marked status: replaced is settled: never a duplicate or stale.
# Links are read as Obsidian reads them: a [[link]] by name, a [text](path) link from the note's folder, else the
# vault's root, else by name; a link holding a folder only by a file whose path ends in it. Not in code spans or code
# blocks. A link to any file counts, a base
# included. With Obsidian's command-line tool on (vault-root.sh --cli), obsidian unresolved adds what it finds, and
# orphans are the notes on both obsidian orphans and deadends; when it fails, the files alone. Only notes are checked
# (vault-files.sh says which). Prints nothing when all is well.
# Exit 2: no vault set, or it can't be reached.
# Usage: vault-check.sh [note]
vault=$("$(dirname "$0")/vault-root.sh")
case $? in 0) ;; 1) echo "no knowledge vault set: /wbc:setup makes one" >&2; exit 2 ;; *) exit 2 ;; esac
note=
if [ -n "$1" ]; then
  # A path holds a / or ends in .md; anything else is a name, never a file where the session runs.
  case $1 in
    */* | *.md)
      if [ -f "$1" ]; then note=$(cd "$(dirname "$1")" && pwd -P)/$(basename "$1")
      elif [ -f "$vault/$1" ]; then note=$vault/$1
      fi ;;
  esac
  [ -n "$note" ] || note=$("$(dirname "$0")/vault-note.sh" path "$1") || { echo "no note named $1 in $vault" >&2; exit 1; }
  case $note in "$vault"/*) note=${note#"$vault"/} ;; *) echo "$1 isn't in the vault at $vault" >&2; exit 1 ;; esac
  case $("$(dirname "$0")/vault-files.sh" "$vault/$note" | cut -f1) in
    note) kind= ;;
    work) kind="a record's working file" ;;
    doc) kind="one of an idea's docs" ;;
    template) kind="a template" ;;
    *) kind="a file of another kind" ;;
  esac
  [ -z "$kind" ] || { echo "$note is $kind, not a note: nothing to check" >&2; exit 1; }
fi
cutoff=$(date -v-90d +%Y-%m-%d 2>/dev/null || date -d '90 days ago' +%Y-%m-%d)

# obsidian <args> from the vault's folder, its output in $out, given 10 seconds (TERM, then KILL if it ignores a plain
# kill); fails on a failing exit, a timeout or an "Error:" line, since the tool exits 0 when a command fails.
out=
ob() {
  out=
  tmp=$(mktemp "${TMPDIR:-/tmp}/wbc.XXXXXX") || return 1
  (cd "$vault" && exec obsidian "$@") </dev/null >"$tmp" 2>&1 &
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
# A trailing "." keeps an empty answer apart from no answer.
cli_unresolved= cli_orphans= cli_deadends=
if "$(dirname "$0")/vault-root.sh" --cli; then
  ob unresolved verbose format=tsv && cli_unresolved=$out${out:+
}.
  if [ -z "$note" ] && ob orphans; then
    o=$out
    ob deadends && cli_orphans=$o${o:+
}. && cli_deadends=$out${out:+
}.
  fi
fi

files=$(mktemp "${TMPDIR:-/tmp}/wbc.XXXXXX") || exit 1
trap 'rm -f "$files"' EXIT
"$(dirname "$0")/vault-files.sh" > "$files" || exit 2
NOTE=$note VAULT=$vault IDEAS=$([ -f "$vault/templates/idea.md" ] && echo 1) CUTOFF=$cutoff CLI_UNRESOLVED=$cli_unresolved CLI_ORPHANS=$cli_orphans CLI_DEADENDS=$cli_deadends awk '
  function unq(v) { sub(/^[ \t]+/, "", v); sub(/[ \t]+$/, "", v); if (v ~ /^".*"$/ || v ~ /^\047.*\047$/) v = substr(v, 2, length(v) - 2); return v }
  function key(n) { n = tolower(n); gsub(/[^a-z0-9]/, "", n); sub(/s$/, "", n); return n }
  function tagkey(t) { t = tolower(t); gsub(/[-_]/, "", t); return t }
  # The file a name leads to (case aside, a note first), else nothing.
  function byname(n) { n = tolower(n); return (n in note) ? note[n] : (n in any) ? any[n] : "" }
  # A path with its . and .. parts worked out.
  function norm(p,   n, a, i, k, seg, o) {
    n = split(p, a, "/"); k = 0
    for (i = 1; i <= n; i++) { if (a[i] == "" || a[i] == ".") continue; if (a[i] == "..") { if (k) k--; continue }; seg[++k] = a[i] }
    o = ""; for (i = 1; i <= k; i++) o = o (i > 1 ? "/" : "") seg[i]
    return o
  }
  # A file whose path is t or ends in /t, .md or not, case aside.
  function ends(t,   p, n, c, k) {
    t = tolower(t)
    for (p in all) {
      n = tolower(p)
      for (k = 1; k <= 2; k++) { c = (k == 1) ? t : t ".md"; if (n == c || substr(n, length(n) - length(c)) == "/" c) return p }
    }
    return ""
  }
  function keep(src, t, p) { nl[src]++; lk[src, nl[src]] = t; to[src, nl[src]] = p }
  # [[links]] in s: the target, no heading, block or alias (nor the \ a table puts before |).
  function links(s, src,   t) {
    while (match(s, /\[\[[^]]+\]\]/)) {
      t = substr(s, RSTART + 2, RLENGTH - 4); s = substr(s, RSTART + RLENGTH)
      sub(/[#|].*/, "", t); sub(/\\$/, "", t); if (t == "") continue
      keep(src, t, index(t, "/") ? ends(norm(t)) : byname(t))
    }
  }
  # [text](path) links in s to files in the vault: from the folder dir, else the root, else by name; a web link or an
  # anchor aside.
  function mdlinks(s, src, dir,   t, p, n) {
    while (match(s, /\]\([^)]+\)/)) {
      t = substr(s, RSTART + 2, RLENGTH - 3); s = substr(s, RSTART + RLENGTH)
      sub(/^[ \t]*</, "", t); sub(/>[ \t]*$/, "", t); sub(/[ \t]+".*"$/, "", t)
      if (t ~ /^[A-Za-z][A-Za-z0-9+.-]*:/ || t ~ /^#/) continue
      sub(/#.*/, "", t); gsub(/%20/, " ", t); if (t == "") continue
      p = norm(dir "/" t)
      if (!(p in all)) { p = norm(t); if (!(p in all)) p = index(t, "/") ? ends(p) : byname(t) }
      keep(src, t, p)
    }
  }
  function tags(s, src,   t) {
    while (match(s, /(^|[ \t(])#[A-Za-z][A-Za-z0-9_\/-]*/)) {
      t = substr(s, RSTART, RLENGTH); s = substr(s, RSTART + RLENGTH); sub(/^[^#]*#/, "", t); tag(t)
    }
  }
  function tag(t) { if (t == "") return; if (!((tagkey(t), t) in seen)) { seen[tagkey(t), t] = 1; sp[tagkey(t)] = sp[tagkey(t)] ? sp[tagkey(t)] "\034" t : t } }
  function rel(f) { return substr(f, length(ENVIRON["VAULT"]) + 2) }
  BEGIN {
    while ((getline row < ARGV[1]) > 0) {
      split(row, x, "\t"); f = x[2]; all[rel(f)] = 1
      b = tolower(f); sub(/.*\//, "", b); any[b] = rel(f)
      if (b ~ /\.md$/) { sub(/\.md$/, "", b); any[b] = rel(f); if (x[1] == "note") note[b] = rel(f) }
      if (x[1] == "note") md[++nmd] = f
    }
    ARGV[1] = ""
    for (i = 1; i <= nmd; i++) {
      f = md[i]; r = rel(f); fm = 0; code = 0; k = ""; ln0 = 0
      dir = r; if (!sub(/\/[^\/]*$/, "", dir)) dir = ""
      while ((getline line < f) > 0) {
        ln0++
        if (ln0 == 1 && line == "---") { fm = 1; continue }
        if (fm && line == "---") { fm = 0; continue }
        if (fm) {
          if (line ~ /^[A-Za-z_][A-Za-z0-9_-]*:/) { k = substr(line, 1, index(line, ":") - 1); v = substr(line, index(line, ":") + 1) }
          else if (line ~ /^[ \t]*- /) { v = line; sub(/^[ \t]*- /, "", v) }
          else continue
          links(v, r)
          v = unq(v); if (v ~ /^\[.*\]$/) v = substr(v, 2, length(v) - 2)
          if (k == "type") type[r] = v
          else if (k == "verified") verified[r] = v
          else if (k == "status") status[r] = v
          else if (k == "aliases" && v != "") { c = split(v, a, ","); for (j = 1; j <= c; j++) alias[r] = alias[r] "\034" unq(a[j]) }
          else if (k == "tags" && v != "") { c = split(v, a, ","); for (j = 1; j <= c; j++) tag(unq(a[j])) }
          continue
        }
        if (line ~ /^[ \t]*(```|~~~)/) { code = !code; continue }
        if (code) continue
        gsub(/`[^`]*`/, "", line)
        links(line, r); mdlinks(line, r, dir); tags(line, r)
      }
      close(f); file[r] = 1
    }
    hub["repo"] = hub["feature"] = hub["topic"] = hub["person"] = 1
    # Links both ways; one from a note to itself does not count.
    for (r in file) for (j = 1; j <= nl[r]; j++) {
      t = to[r, j]
      if (t != "" && t != r) { out[r] = 1; inc[t] = 1; if (hub[type[t]] || type[t] == "idea" && ENVIRON["IDEAS"] != "") hashub[r] = 1 }
    }
    one = ENVIRON["NOTE"]
    # Unresolved links from the files, and from the tool when on: the sort below drops a link both found.
    for (r in file) if (one == "" || r == one)
      for (j = 1; j <= nl[r]; j++) if (to[r, j] == "") print "unresolved " (one == "" ? r " " : "") lk[r, j]
    c = split(ENVIRON["CLI_UNRESOLVED"], L, "\n")
    for (j = 1; j < c; j++) {
      split(L[j], x, "\t")
      if (one != "" && x[3] == one) print "unresolved " x[1]
      else if (one == "" && (x[3] in file)) print "unresolved " x[3] " " x[1]
    }
    if (one != "") {
      if (!hashub[one] && !hub[type[one]] && type[one] != "day" && !(type[one] == "idea" && ENVIRON["IDEAS"] != "")) print "no-hub"
      exit
    }
    if (ENVIRON["CLI_ORPHANS"] != "") {
      c = split(ENVIRON["CLI_DEADENDS"], L, "\n"); for (j = 1; j < c; j++) dead[L[j]] = 1
      c = split(ENVIRON["CLI_ORPHANS"], L, "\n"); for (j = 1; j < c; j++) if (L[j] in dead) alone[L[j]] = 1
    } else for (r in file) if (!inc[r] && !out[r]) alone[r] = 1
    for (r in alone) if ((r in file) && r !~ /^daily\// && r != "Vault guide.md" && type[r] != "day") print "orphan " r
    for (r in file) if (hub[type[r]] && status[r] != "replaced") {
      b = r; sub(/.*\//, "", b); sub(/\.md$/, "", b)
      c = split(b alias[r], a, "\034")
      for (j = 1; j <= c; j++) if ((kk = key(a[j])) != "") {
        if ((kk in owner) && owner[kk] != r && !((owner[kk], r) in said)) { print "duplicate " owner[kk] " " r; said[owner[kk], r] = 1 }
        else if (!(kk in owner)) owner[kk] = r
      }
      if (verified[r] == "") print "stale " r " never"
      else if (verified[r] < ENVIRON["CUTOFF"]) print "stale " r " " verified[r]
    }
    for (t in sp) if (index(sp[t], "\034")) { c = split(sp[t], a, "\034"); for (j = 2; j <= c; j++) print "tag " a[1] " " a[j] }
  }' "$files" | sort -u
