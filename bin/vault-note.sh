#!/bin/sh
# Makes, moves and marks notes in your knowledge vault (vault-root.sh): the one way skills change where a note lives or
# what its properties say. With Obsidian's command-line tool on (vault-root.sh --cli) it runs only obsidian create, move,
# folders and property:set, from the vault's folder, each with a time limit and checked by what it did, since the tool
# exits 0 even when a command fails; anything else, or a command that didn't work, is done with plain files. A note is given by
# its path (holding a / or ending in .md) or its name, cleaned as new cleans it. A plan or research folder's working
# files and an idea's docs aren't notes (vault-files.sh says which): no name is looked up among them.
#   new <kind> <name> [folder]   A note from the vault's templates/<kind>.md, else the plugin's preset, {{title}} and
#                                {{date}} filled. Each character a note's name or a link can't hold (/ \ : # ^ | [ ] * "
#                                < > ?) becomes a space, so take the name from the path printed. Placed by its kind, or
#                                in [folder]: a review's, or any folder when no vault is set. Prints the new path.
#                                A day whose name starts with a date goes where days puts it, and days runs first.
#                                Exit 3: a note already has that name (case aside, templates/ aside), or a plan,
#                                research or idea folder of that name exists, one in an idea's folder included when
#                                [folder] is there; its path printed.
#                                An idea only in a vault with its own templates/idea.md, the sign setup turned ideas on
#                                there: else exit 1, making nothing, since an ideas/ folder there may be the user's.
#   move <note> <folder>         Prints the new path. A folder record, or its own note, moves whole. Exit 3: the target
#                                exists.
#   archive <record folder>      The folder, its note inside, to completed/<today>-<its name>/ beside it, completed/
#                                made when missing. Prints the new path; a plan kept in an idea's folder stays there,
#                                its own path printed. Exit 3: the target exists (never moved into it); exit 1: the
#                                folder is in a completed/ already, or isn't a plan, research or idea folder holding its
#                                own note.
#   rename <note> <name>         The note under a new name, cleaned as new cleans it, each link to it fixed: through
#                                Obsidian's move, else by rewriting [[old name]] links (case aside) in every note. A folder
#                                record's own note renames its folder too, a date in front kept. Prints the new path.
#                                Exit 3: a note already has that name; its path printed.
#   set <note> <property> <value>...    Several values make a list, and so does one in a property that holds a list
#                                       or that notes keep as one (aliases, tags, repos, tickets, about, day).
#   push <note> <property> <value>      Adds the value to a list unless it's there.
#   add <note> <heading> <line>         The line at the end of that heading's section; a missing heading is added just
#                                       above "## My notes". Never under "## My notes", which is the user's.
#   put <note> <heading> < blocks       Each "### <name>" block read from stdin replaces its namesake under "## <heading>",
#                                       else goes at that section's end; a missing heading is added as add adds one.
#                                       Every other line stays. Exit 1: stdin isn't only ### blocks.
#   touch <note>                 What every save does: today's day note made when missing (new day), [[<today>]] on
#                                the note's day list unless there, its updated set to today, and a folder record's own
#                                note's "## Files" listed as files lists it. Prints the day note's path.
#   files <note>                 A folder record's own note: its "## Files" rewritten to list each file in its folder
#                                (hidden ones aside) as a relative Markdown link, spaces and brackets escaped; every
#                                other line there stays above them, a link elsewhere included (a URL, an absolute or
#                                ../ path, an anchor). A missing heading is added as add adds one.
#   path <name>                  The note with that name. Exit 1: none.
#   days                         Files each day note in daily/ whose name starts with a date (YYYY-MM-DD) in
#                                daily/<YYYY>/<MM>/, or daily/past-years/<YYYY>/<MM>/ once that year is over, so no
#                                folder holds a year's worth. Prints each new path. Plain moves, since links go by name.
#                                One whose place holds a note already stays where it is, said on stderr.
# set, push, add, put, files and rename's link fixes hold a lock beside each note while they read and write it, so two calls at once
# both land. A note keeps its mode, and a symlinked note is written where it points.
# With a vault set, each note and folder given must be in it, and hold no ".." part, so a permission that lets the script
# run unasked reaches no other file; with none set (a vault setup is still building), any is taken.
# Exit 2: the vault is needed (new with no folder, path, days, a note given by name, a note or folder given while it's
# set but unreachable) and none is set or reachable.
usage() { sed -n '/^#   /p' "$0" | sed 's/^# *//' >&2; exit 1; }
die() { echo "$*" >&2; exit 1; }
vault=$("$(dirname "$0")/vault-root.sh" 2>/dev/null); vst=$?
need_vault() {
  [ "$vst" -eq 0 ] && return 0
  [ "$vst" -eq 1 ] && echo "no knowledge vault set: /wbc:setup makes one" >&2
  [ "$vst" -eq 1 ] || "$(dirname "$0")/vault-root.sh" >/dev/null
  exit 2
}
cli=
[ "$vst" -eq 0 ] && "$(dirname "$0")/vault-root.sh" --cli && cli=1
in_vault() { [ "$vst" -eq 0 ] && case $1 in "$vault"/*) true ;; *) false ;; esac; }

# obsidian <args>, from the vault's folder, its output in $ob_out, given 10 seconds: a question Obsidian asks in its
# window would hold it, and if it ignores a plain kill, SIGKILL finishes it; fails on a failing exit, a timeout or an
# "Error:" line, since the tool exits 0 on failure.
ob_out=
ob() {
  ob_out=
  ob_tmp=$(mktemp "${TMPDIR:-/tmp}/wbc.XXXXXX") || return 1
  (cd "$vault" && exec obsidian "$@") </dev/null >"$ob_tmp" 2>&1 &
  pid=$! n=0
  while kill -0 "$pid" 2>/dev/null; do
    if [ "$n" -ge 100 ]; then
      {
        kill "$pid"
        k=0; while [ "$k" -lt 5 ] && kill -0 "$pid"; do sleep 0.1; k=$((k + 1)); done
        kill -0 "$pid" && kill -9 "$pid"
        wait "$pid"
      } 2>/dev/null
      rm -f "$ob_tmp"; return 1
    fi
    sleep 0.1; n=$((n + 1))
  done
  wait "$pid"; st=$?
  ob_out=$(cat "$ob_tmp"); rm -f "$ob_tmp"
  [ "$st" -eq 0 ] && ! printf '%s\n' "$ob_out" | grep -q '^Error:'
}

# Whether Obsidian's vault tree already has the folder $1 (an absolute path inside $vault). Calling obsidian create or
# move into a folder mkdir just made, before Obsidian indexes it, can detach the file from the folder tree (parent =
# null) so it vanishes in Obsidian until reload; falling back to plain files lets Obsidian's watcher index both cleanly.
has_folder() {
  [ "$1" = "$vault" ] && return 0
  ob folders && printf '%s\n' "$ob_out" | tr -d '\r' |
    F="${1#"$vault"/}" awk '{ sub(/^\/+/, ""); sub(/\/+$/, ""); if ($0 == ENVIRON["F"]) { f = 1; exit } } END { exit !f }'
}

# The name with each character a note's name or a link can't hold as a space, runs of spaces as one.
clean() { printf '%s\n' "$1" | sed 's@[][/\\:#^|*"<>?]@ @g; s/  */ /g; s/^ //; s/ $//'; }

# The vault's notes, one path a line, as vault-files.sh tells them apart.
notes() { "$(dirname "$0")/vault-files.sh" | awk -F '\t' '$1 == "note" { print $2 }'; }

# The path of the note named $1 (case aside).
find_name() {
  notes | N=$1 awk '{ b = $0; sub(/.*\//, "", b); sub(/\.md$/, "", b); if (tolower(b) == tolower(ENVIRON["N"])) { print; exit } }'
}

# The folder a day note named $1 belongs in: daily/<YYYY>/<MM>, under daily/past-years once that year is over; daily
# itself for a name that doesn't start with a date.
day_dir() {
  case $1 in [0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]*) ;; *) echo "$vault/daily"; return ;; esac
  dy=${1%%-*} dm=${1#*-}; dm=${dm%%-*}
  if [ "$dy" -lt "$(date +%Y)" ]; then echo "$vault/daily/past-years/$dy/$dm"; else echo "$vault/daily/$dy/$dm"; fi
}

# days: each day note in daily/ whose name starts with a date, moved to its day_dir; the folders it leaves empty go,
# daily/ and daily/past-years/ aside, a lone .DS_Store with them: Finder leaves one in each folder it opens.
file_days() {
  [ -d "$vault/daily" ] || return 0
  (cd "$vault/daily" && find . -type f -name '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]*.md' ! -path '*/.*') |
    while IFS= read -r f; do
      f=$vault/daily/${f#./} dn=$(basename "$f")
      to=$(day_dir "${dn%.md}")
      [ "$(dirname "$f")" = "$to" ] && continue
      [ -e "$to/$dn" ] && { echo "left $f where it is: $to/$dn is there" >&2; continue; }
      { mkdir -p "$to" && mv "$f" "$to/$dn"; } || { echo "can't move $f to $to" >&2; continue; }
      echo "$to/$dn"
      from=$(dirname "$f")
      while [ "$from" != "$vault/daily" ] && [ "$from" != "$vault/daily/past-years" ]; do
        [ "$(ls -A "$from")" = .DS_Store ] && rm -f "$from/.DS_Store"
        rmdir "$from" 2>/dev/null || break
        from=$(dirname "$from")
      done
    done
}

# The folder of the plan, research or idea record whose own note is $1, else nothing.
record_folder() {
  in_vault "$1" || return 0
  "$(dirname "$0")/vault-files.sh" "$1" | awk -F '\t' '$1 == "note" && $3 != "" { print $3 }'
}

abs() { (cd "$(dirname "$1")" 2>/dev/null && printf '%s/%s\n' "$(pwd -P)" "$(basename "$1")"); }

# The absolute path $1 has, or will have once made: its nearest folder that's there, resolved, then the rest.
resolve() {
  case $1 in /*) r=$1 ;; *) r=$(pwd -P)/$1 ;; esac
  r=${r%/} rest=
  until [ -z "$r" ] || [ -d "$r" ]; do rest=/${r##*/}$rest; r=${r%/*}; done
  r=$(cd "${r:-/}" && pwd -P); printf '%s%s\n' "${r%/}" "$rest"
}

# With a vault set, refuses a path outside it (exit 1), or any path while it can't be reached (exit 2).
inside() {
  [ "$vst" -eq 1 ] && return 0
  need_vault
  in_vault "$1" || die "${1%/x} isn't in the knowledge vault at $vault: with a vault set, only notes there are changed"
}

# With a vault set, refuses a path given with a ".." part, before anything is made: resolve keeps the part that isn't
# there yet as text, so a ".." in it could climb out of the vault once mkdir makes it.
no_dots() {
  [ "$vst" -eq 1 ] && return 0
  case /$1/ in */../*) die "$1: a path with .. in it isn't taken while a knowledge vault is set" ;; esac
}

# A note given by path (as it stands, or from the vault's root) or by name. A bare name is always a name, so a file or
# folder of that name where the session runs is never taken for the note.
note_of() {
  case $1 in
    */* | *.md)
      no_dots "$1"
      [ -e "$1" ] && { p=$(abs "$1"); inside "$p"; echo "$p"; return; }
      need_vault
      [ -e "$vault/$1" ] && { p=$(abs "$vault/$1"); inside "$p"; echo "$p"; return; } ;;
    *) need_vault ;;
  esac
  p=$(find_name "$(clean "${1%.md}")")
  [ -n "$p" ] || die "no note named $1 in $vault"
  echo "$p"
}

lock=
unlock() { [ -n "$lock" ] && rmdir "$lock" 2>/dev/null; lock=; }
take_lock() {
  lock=$(dirname "$1")/.$(basename "$1").lock n=0
  until mkdir "$lock" 2>/dev/null; do
    [ "$n" -ge 100 ] && { lock=; die "$1 is locked by another call: if none is running, remove $(dirname "$1")/.$(basename "$1").lock"; }
    sleep 0.1; n=$((n + 1))
  done
  trap unlock EXIT
  trap 'unlock; exit 1' INT TERM
}

# Writes stdin over the note through a temp file beside it, so a reader never sees half a note. The note keeps its mode
# (a new one gets the umask's); a symlinked note is written where it points, in place, so the link stays.
replace() {
  if [ -L "$1" ]; then
    tmp=$(mktemp "${TMPDIR:-/tmp}/wbc.XXXXXX") || return 1
    cat > "$tmp" && cat "$tmp" > "$1"; st=$?; rm -f "$tmp"; return $st
  fi
  tmp=$(mktemp "$(dirname "$1")/.vault-note.XXXXXX") || return 1
  if [ -f "$1" ]; then cp -p "$1" "$tmp"; else chmod "$(printf '%o' $((0666 & ~$(umask))))" "$tmp"; fi &&
    cat > "$tmp" && mv "$tmp" "$1"
}

# Whether the note $1's property $2 holds a list, or is one that notes keep as a list.
is_list() {
  case $2 in aliases | tags | repos | tickets | about | day) return 0 ;; esac
  PROP=$2 awk 'NR == 1 && $0 != "---" { exit } NR > 1 && $0 == "---" { exit }
    hit { if ($0 ~ /^[ \t]*- /) list = 1; exit }
    index($0, ENVIRON["PROP"] ":") == 1 { x = substr($0, length(ENVIRON["PROP"]) + 2); gsub(/^[ \t]+|[ \t]+$/, "", x)
      if (x ~ /^\[.*\]$/) list = 1; if (x != "") exit; hit = 1 }
    END { exit !list }' "$1"
}

# Rewrites each [[link]] to the note named $1 (case aside, a path in the link aside) into a link to $2, in every note
# and every idea's doc, as Obsidian would, each under its lock.
relink() {
  "$(dirname "$0")/vault-files.sh" | awk -F '\t' '$1 == "note" || $1 == "doc" { print $2 }' | while IFS= read -r f; do
    grep -qiF "[[" "$f" || continue
    new=$(OLD=$1 NEW=$2 awk '
      { s = $0; out = ""
        while ((i = index(s, "[[")) > 0) {
          out = out substr(s, 1, i + 1); s = substr(s, i + 2)
          match(s, /^[^]|#]*/); t = substr(s, 1, RLENGTH); b = t; sub(/.*\//, "", b); sub(/\.md$/, "", b)
          if (b != "" && tolower(b) == tolower(ENVIRON["OLD"]) && substr(s, RLENGTH + 1, 1) ~ /[]|#]/) {
            out = out ENVIRON["NEW"]; s = substr(s, RLENGTH + 1); hit = 1 }
        }
        print out s }
      END { exit !hit }' "$f") || continue
    take_lock "$f"
    printf '%s\n' "$new" | replace "$f" || die "can't write $f"
    unlock
  done
}

# Prints the note with its frontmatter's property ENVIRON[PROP] set to the lines of ENVIRON[VALS] (MODE set), or with
# ENVIRON[VALS] added to its list unless there (MODE push). A note with no frontmatter gains one.
props() {
  awk '
    function q(v) {
      if (v ~ /^[A-Za-z0-9_.\/+-]([A-Za-z0-9 _.\/@+-]*[A-Za-z0-9_.\/@+-])?$/) return v
      gsub(/\\/, "\\\\", v); gsub(/"/, "\\\"", v); return "\"" v "\""
    }
    function unq(v) {
      sub(/^[ \t]+/, "", v); sub(/[ \t]+$/, "", v)
      if (v ~ /^".*"$/) { v = substr(v, 2, length(v) - 2); gsub(/\\"/, "\"", v); gsub(/\\\\/, "\\", v) }
      else if (v ~ /^\047.*\047$/) v = substr(v, 2, length(v) - 2)
      return v
    }
    # Splits an inline list s into a[] on its commas outside quotes; returns the count.
    function splitq(s, a,   i, c, cur, qc, k) {
      k = 0; cur = ""; qc = ""
      for (i = 1; i <= length(s); i++) {
        c = substr(s, i, 1)
        if (qc != "") { cur = cur c; if (c == "\\" && qc == "\"") { i++; cur = cur substr(s, i, 1) } else if (c == qc) qc = "" }
        else if (c == "\"" || c == "\047") { qc = c; cur = cur c }
        else if (c == ",") { a[++k] = cur; cur = "" }
        else cur = cur c
      }
      a[++k] = cur; return k
    }
    function entry(   i, out) {
      if (ENVIRON["MODE"] == "set" && n == 1 && ENVIRON["ISLIST"] == "") return prop ": " q(item[1])
      if (n == 0) return prop ": []"
      out = prop ":"
      for (i = 1; i <= n; i++) out = out "\n  - " q(item[i])
      return out
    }
    function add(v,   i) { for (i = 1; i <= n; i++) if (item[i] == v) return; item[++n] = v }
    BEGIN {
      prop = ENVIRON["PROP"]; n = 0
      if (ENVIRON["MODE"] == "set") { c = split(ENVIRON["VALS"], v, "\n"); for (i = 1; i <= c; i++) item[++n] = v[i] }
    }
    { line[NR] = $0 }
    END {
      if (line[1] != "---") { print "---"; if (ENVIRON["MODE"] == "push") add(ENVIRON["VALS"]); print entry(); print "---"; if (NR) print ""; for (i = 1; i <= NR; i++) print line[i]; exit }
      for (e = 2; e <= NR && line[e] != "---"; e++) ;
      for (i = 2; i < e; i++) if (index(line[i], prop ":") == 1) break
      s = i
      if (s < e) {
        rest = substr(line[s], length(prop) + 2)
        for (t = s + 1; t < e && line[t] ~ /^([ \t]|-)/; t++)
          if (ENVIRON["MODE"] == "push" && line[t] ~ /^[ \t]*- /) { x = line[t]; sub(/^[ \t]*- /, "", x); add(unq(x)) }
        if (ENVIRON["MODE"] == "push") {
          sub(/^[ \t]+/, "", rest); sub(/[ \t]+$/, "", rest)
          if (rest ~ /^\[.*\]$/) { rest = substr(rest, 2, length(rest) - 2); c = splitq(rest, v); for (j = 1; j <= c; j++) if (unq(v[j]) != "") add(unq(v[j])) }
          else if (rest != "") add(unq(rest))
        }
      } else t = s
      if (ENVIRON["MODE"] == "push") add(ENVIRON["VALS"])
      for (i = 1; i < s; i++) print line[i]
      print entry()
      for (i = t; i <= NR; i++) print line[i]
    }'
}

case $1 in
  new)
    kind=$2 name=$(clean "$3") folder=$4
    [ -n "$kind" ] && [ -n "$name" ] || usage
    [ "$kind" = idea ] && [ "$vst" -eq 0 ] && [ ! -f "$vault/templates/idea.md" ] &&
      die "this vault has no idea kind yet: a rerun of /wbc:setup adds it"
    if [ -n "$folder" ]; then
      no_dots "$folder"
      inside "$(resolve "$folder")/x"
      # A plan's own folder in an idea's: one that's there already holds the user's docs.
      case $kind:$(resolve "$folder") in
        plan:"$vault"/ideas/*/*) [ ! -e "$folder" ] || { resolve "$folder"; exit 3; } ;;
      esac
      mkdir -p "$folder" || die "can't make $folder"
      dir=$(cd "$folder" && pwd -P)
    else
      need_vault
      case $kind in
        repo) dir=$vault/repos ;; feature) dir=$vault/features ;; topic) dir=$vault/topics ;;
        person) dir=$vault/people ;; todo) dir=$vault/todos ;; day) file_days > /dev/null; dir=$(day_dir "$name") ;;
        plan) dir=$vault/plans/$name ;; research) dir=$vault/research/$name ;; idea) dir=$vault/ideas/$name ;;
        *) die "a $kind note goes in a folder you name: vault-note.sh new $kind <name> <folder>" ;;
      esac
    fi
    if in_vault "$dir/x"; then hit=$(find_name "$name")
    else hit=$(find "$dir" -maxdepth 1 -type f -name '*.md' | awk -v n="$name" '{ b = $0; sub(/.*\//, "", b); sub(/\.md$/, "", b); if (tolower(b) == tolower(n)) { print; exit } }')
    fi
    [ -n "$hit" ] && { echo "$hit"; exit 3; }
    [ -z "$folder" ] && case $kind in plan | research | idea) [ -e "$dir" ] ;; *) false ;; esac && { echo "$dir"; exit 3; }
    tmpl=$(dirname "$0")/../presets/knowledge/templates/$kind.md
    own=
    [ "$vst" -eq 0 ] && [ -f "$vault/templates/$kind.md" ] && { tmpl=$vault/templates/$kind.md; own=1; }
    [ -f "$tmpl" ] || die "no template for a $kind note"
    mkdir -p "$dir" || die "can't make $dir"
    out=$dir/$name.md
    # Obsidian fills a template only from the folder its Templates settings name, and only cleanly into a folder it knows.
    if [ -n "$cli" ] && [ -n "$own" ] && in_vault "$out" && grep -qs '"folder": *"templates/*"' "$vault/.obsidian/templates.json" && has_folder "$dir"; then
      ob create path="${out#"$vault"/}" template="$kind"
    fi
    if [ ! -s "$out" ]; then
      today=$(date +%Y-%m-%d)
      esc=$(printf '%s\n' "$name" | sed 's/[&\\@]/\\&/g')
      sed -e "s@{{title}}@$esc@g" -e "s@{{date}}@$today@g" "$tmpl" | replace "$out" || die "can't write $out"
    fi
    echo "$out" ;;
  move)
    [ -n "$2" ] && [ -n "$3" ] || usage
    src=$(note_of "$2") || exit $?
    folder=$(record_folder "$src"); [ -n "$folder" ] && src=$folder
    no_dots "$3"
    inside "$(resolve "$3")/x"
    mkdir -p "$3" || die "can't make $3"
    to=$(cd "$3" && pwd -P)
    dest=$to/$(basename "$src")
    [ -e "$dest" ] && { echo "$dest"; exit 3; }
    # Through Obsidian only when it updates links unasked and already knows the folder: else it asks in its window, or
    # detaches the moved file from the folder tree until reload.
    if [ -n "$cli" ] && [ -f "$src" ] && in_vault "$src" && in_vault "$dest" && grep -qs '"alwaysUpdateLinks": *true' "$vault/.obsidian/app.json" && has_folder "$to"; then
      ob move path="${src#"$vault"/}" to="${dest#"$vault"/}"
    fi
    [ -e "$dest" ] || mv "$src" "$dest" || die "can't move $src to $to"
    echo "$dest" ;;
  archive)
    [ -n "$2" ] || usage
    no_dots "$2"
    [ -d "$2" ] || die "no folder $2"
    src=$(cd "$2" && pwd -P)
    inside "$src/x"
    up=$(dirname "$src")
    [ "$(basename "$up")" = completed ] && die "$src is archived already"
    # Only a record folder: a wrong path would otherwise move day notes, or the whole vault out of itself.
    own=$src/$(basename "$src").md
    [ -f "$own" ] && { [ "$vst" -eq 1 ] || [ "$(record_folder "$own")" = "$src" ]; } ||
      die "$src isn't a plan, research or idea folder holding its own note"
    case $src in "$vault"/ideas/*/*) echo "$src"; exit 0 ;; esac
    dest=$up/completed/$(date +%Y-%m-%d)-$(basename "$src")
    [ -e "$dest" ] && { echo "$dest"; exit 3; }
    mkdir -p "$up/completed" && mv "$src" "$dest" || die "can't move $src to $dest"
    echo "$dest" ;;
  rename)
    [ -n "$2" ] && [ -n "$3" ] || usage
    src=$(note_of "$2") || exit $?
    name=$(clean "$3"); [ -n "$name" ] || usage
    old=$(basename "$src" .md)
    if in_vault "$src"; then
      hit=$(find_name "$name"); [ -n "$hit" ] && [ "$hit" != "$src" ] && { echo "$hit"; exit 3; }
    fi
    folder=$(record_folder "$src")
    if [ -n "$folder" ]; then
      # The tool moves one note at a time, so a folder record goes as plain files.
      f=$(basename "$folder")
      pre=$(printf '%s\n' "$f" | sed -n 's/^\([0-9]\{4\}-[0-9]\{2\}-[0-9]\{2\}-\).*/\1/p')
      nf=$(dirname "$folder")/$pre$name
      [ -e "$nf" ] && { echo "$nf"; exit 3; }
      mv "$folder" "$nf" && mv "$nf/$(basename "$src")" "$nf/$name.md" || die "can't rename $folder to $nf"
      dest=$nf/$name.md
    else
      dest=$(dirname "$src")/$name.md
      if [ "$(printf '%s' "$old" | tr '[:upper:]' '[:lower:]')" != "$(printf '%s' "$name" | tr '[:upper:]' '[:lower:]')" ]; then
        [ -e "$dest" ] && { echo "$dest"; exit 3; }
      fi
      # Through Obsidian only when it updates links unasked and already knows the folder, as for move.
      if [ -n "$cli" ] && in_vault "$src" && grep -qs '"alwaysUpdateLinks": *true' "$vault/.obsidian/app.json" && has_folder "$(dirname "$dest")"; then
        ob move path="${src#"$vault"/}" to="${dest#"$vault"/}"
      fi
      if ls "$(dirname "$dest")" | grep -qxF "$name.md"; then echo "$dest"; exit 0; fi
      mv "$src" "$dest" || die "can't rename $src to $dest"
    fi
    in_vault "$dest" && relink "$old" "$name"
    echo "$dest" ;;
  set | push)
    [ -n "$2" ] && [ -n "$3" ] && [ $# -ge 4 ] || usage
    [ "$1" = push ] && [ $# -ne 4 ] && usage
    mode=$1 note=$(note_of "$2") || exit $?
    prop=$3; shift 3
    take_lock "$note"
    islist=; is_list "$note" "$prop" && islist=1
    # Obsidian's property:set writes one value; a list it would store as one string.
    if [ "$mode" = set ] && [ $# -eq 1 ] && [ -z "$islist" ] && [ -n "$cli" ] && in_vault "$note"; then
      ob property:set path="${note#"$vault"/}" name="$prop" value="$1"
      PROP=$prop VAL=$1 awk 'NR == 1 && $0 != "---" { exit } NR > 1 && $0 == "---" { exit }
        index($0, ENVIRON["PROP"] ":") == 1 { x = substr($0, length(ENVIRON["PROP"]) + 2); gsub(/^[ \t"]+|[ \t"]+$/, "", x)
          ok = (x == ENVIRON["VAL"]); exit }
        END { exit !ok }' "$note" && { unlock; echo "$note"; exit 0; }
    fi
    vals=$(for v in "$@"; do printf '%s\n' "$v"; done)
    MODE=$mode PROP=$prop VALS=$vals ISLIST=$islist props < "$note" | replace "$note" || die "can't write $note"
    unlock; echo "$note" ;;
  add)
    [ -n "$2" ] && [ -n "$3" ] && [ -n "$4" ] || usage
    note=$(note_of "$2") || exit $?
    heading=$(printf '%s\n' "$3" | sed 's/^#* *//')
    [ "$heading" = "My notes" ] && die "## My notes is the user's: agents never write there"
    take_lock "$note"
    HEADING=$heading LINE=$4 awk '
      { line[NR] = $0 }
      END {
        h = ENVIRON["HEADING"]; mine = NR + 1
        for (i = 1; i <= NR; i++) if (line[i] == "## My notes") { mine = i; break }
        for (i = 1; i < mine; i++) if (line[i] ~ /^#+ / && substr(line[i], index(line[i], " ") + 1) == h) break
        if (i < mine) {
          lvl = index(line[i], " ") - 1
          for (end = i + 1; end < mine; end++) if (line[end] ~ /^#+ / && index(line[end], " ") - 1 <= lvl) break
          for (last = end - 1; last > i && line[last] ~ /^[ \t]*$/; last--) ;
          for (k = 1; k <= last; k++) print line[k]
          if (last == i) print ""
          print ENVIRON["LINE"]
          if (end <= NR) print ""
          for (k = end; k <= NR; k++) print line[k]
        } else {
          for (k = 1; k < mine; k++) print line[k]
          if (mine > 1 && line[mine - 1] !~ /^[ \t]*$/) print ""
          print "## " h; print ""; print ENVIRON["LINE"]
          if (mine <= NR) print ""
          for (k = mine; k <= NR; k++) print line[k]
        }
      }' < "$note" | replace "$note" || die "can't write $note"
    unlock; echo "$note" ;;
  put)
    [ -n "$2" ] && [ -n "$3" ] || usage
    note=$(note_of "$2") || exit $?
    heading=$(printf '%s\n' "$3" | sed 's/^#* *//')
    [ "$heading" = "My notes" ] && die "## My notes is the user's: agents never write there"
    blocks=$(mktemp "${TMPDIR:-/tmp}/wbc.XXXXXX") || die "can't make a temp file"
    cat > "$blocks"
    first=$(awk 'NF { print; exit }' "$blocks")
    case $first in "### "?*) ;; *) rm -f "$blocks"; die "put takes ### blocks on stdin, starting with one" ;; esac
    grep -Eq '^##? ' "$blocks" && { rm -f "$blocks"; die "put takes ### blocks only: no # or ## heading"; }
    take_lock "$note"
    HEADING=$heading BLOCKS=$blocks awk '
      BEGIN {
        while ((getline l < ENVIRON["BLOCKS"]) > 0) {
          if (l ~ /^### /) { nb++; name[nb] = substr(l, 5); body[nb] = l }
          else if (nb) body[nb] = body[nb] "\n" l
        }
        for (b = 1; b <= nb; b++) sub(/(\n[ \t]*)+$/, "", body[b])
      }
      { line[NR] = $0 }
      END {
        h = ENVIRON["HEADING"]; mine = NR + 1
        for (i = 1; i <= NR; i++) if (line[i] == "## My notes") { mine = i; break }
        for (s = 1; s < mine; s++) if (line[s] == "## " h) break
        if (s == mine) {
          for (k = 1; k < mine; k++) print line[k]
          if (mine > 1 && line[mine - 1] !~ /^[ \t]*$/) print ""
          print "## " h
          for (b = 1; b <= nb; b++) { print ""; print body[b] }
          if (mine <= NR) print ""
          for (k = mine; k <= NR; k++) print line[k]
          exit
        }
        for (e = s + 1; e < mine; e++) if (line[e] ~ /^##? /) break
        n = 0; k = s + 1
        while (k < e) {
          if (line[k] ~ /^### /) {
            for (j = k + 1; j < e && line[j] !~ /^#(##?)? /; j++) ;
            for (b = 1; b <= nb; b++) if (!used[b] && name[b] == substr(line[k], 5)) break
            if (b <= nb) {
              used[b] = 1; out[++n] = body[b]
              for (last = j - 1; last > k && line[last] ~ /^[ \t]*$/; last--) ;
              for (m = last + 1; m < j; m++) out[++n] = line[m]
              k = j; continue
            }
          }
          out[++n] = line[k++]
        }
        for (t = n; t > 0 && out[t] ~ /^[ \t]*$/; t--) ;
        for (m = t + 1; m <= n; m++) tail[m - t] = out[m]
        tn = n - t; n = t; added = 0
        for (b = 1; b <= nb; b++) if (!used[b]) { out[++n] = ""; out[++n] = body[b]; added = 1 }
        if (added && tn == 0 && e <= NR) tail[++tn] = ""
        for (k = 1; k <= s; k++) print line[k]
        for (m = 1; m <= n; m++) print out[m]
        for (m = 1; m <= tn; m++) print tail[m]
        for (k = e; k <= NR; k++) print line[k]
      }' < "$note" | replace "$note" || { rm -f "$blocks"; die "can't write $note"; }
    rm -f "$blocks"; unlock; echo "$note" ;;
  touch)
    [ -n "$2" ] || usage
    note=$(note_of "$2") || exit $?
    today=$(date +%Y-%m-%d)
    dayn=$("$0" new day "$today"); st=$?
    [ "$st" -eq 0 ] || [ "$st" -eq 3 ] || exit "$st"
    case $dayn in "$vault"/daily/*) ;; *) die "today's day note can't be made: $dayn has its name" ;; esac
    if [ "$note" != "$dayn" ]; then
      "$0" push "$note" day "[[$today]]" >/dev/null && "$0" set "$note" updated "$today" >/dev/null || exit $?
    fi
    # Here, not only in files, since a save run by hand skipped the separate files call now and then.
    [ -z "$(record_folder "$note")" ] || "$0" files "$note" >/dev/null || exit $?
    echo "$dayn" ;;
  files)
    [ -n "$2" ] || usage
    note=$(note_of "$2") || exit $?
    folder=$(record_folder "$note")
    [ -n "$folder" ] || die "$note isn't a plan, research or idea folder's own note"
    list=$(cd "$folder" && find . -type f ! -path '*/.*' ! -path "./$(basename "$note")" | sed 's|^\./||' | LC_ALL=C sort |
      awk '{ t = $0; gsub(/%/, "%25", t); gsub(/ /, "%20", t); gsub(/\(/, "%28", t); gsub(/\)/, "%29", t); gsub(/#/, "%23", t)
             gsub(/\[/, "%5B", t); gsub(/\]/, "%5D", t); s = $0; gsub(/\[/, "\\[", s); gsub(/\]/, "\\]", s)
             print "- [" s "](" t ")" }')
    take_lock "$note"
    LIST=$list awk '
      # A link the list makes: a relative one into the folder. A URL, an absolute or ../ path or an anchor was put
      # there by hand, and stays.
      function own(l,   t) {
        if (l !~ /^- \[([^]\\]|\\.)*\]\([^)]*\)[ \t]*$/) return 0
        t = l; sub(/^- \[([^]\\]|\\.)*\]\(/, "", t); sub(/\)[ \t]*$/, "", t)
        return t !~ /^[A-Za-z][A-Za-z0-9+.-]*:/ && t !~ /^[\/#]/ && t !~ /^\.\.\//
      }
      { line[NR] = $0 }
      END {
        n = split(ENVIRON["LIST"], l, "\n"); mine = NR + 1
        for (i = 1; i <= NR; i++) if (line[i] == "## My notes") { mine = i; break }
        for (s = 1; s < mine; s++) if (line[s] == "## Files") break
        if (s == mine) {
          for (k = 1; k < mine; k++) print line[k]
          if (mine > 1 && line[mine - 1] !~ /^[ \t]*$/) print ""
          print "## Files"; if (n) print ""; for (k = 1; k <= n; k++) print l[k]
          if (mine <= NR) print ""
          for (k = mine; k <= NR; k++) print line[k]
          exit
        }
        for (e = s + 1; e < mine; e++) if (line[e] ~ /^##? /) break
        m = 0
        for (i = s + 1; i < e; i++) if (!own(line[i])) keep[++m] = line[i]
        for (a = 1; a <= m && keep[a] ~ /^[ \t]*$/; a++) ;
        for (b = m; b >= a && keep[b] ~ /^[ \t]*$/; b--) ;
        for (k = 1; k <= s; k++) print line[k]
        if (a <= b) { print ""; for (k = a; k <= b; k++) print keep[k] }
        if (n) { print ""; for (k = 1; k <= n; k++) print l[k] }
        if (e <= NR) print ""
        for (k = e; k <= NR; k++) print line[k]
      }' < "$note" | replace "$note" || die "can't write $note"
    unlock; echo "$note" ;;
  path)
    [ -n "$2" ] || usage
    need_vault
    p=$(find_name "$(clean "${2%.md}")")
    [ -n "$p" ] || exit 1
    echo "$p" ;;
  days)
    need_vault
    file_days ;;
  *) usage ;;
esac
