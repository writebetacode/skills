#!/bin/sh
# Compares a knowledge vault's folder with the plugin's layout and its presets (presets/knowledge/), for setup. Paths
# print from the vault's root, a line each, tab-separated:
#   add <path>                    a layout folder, or a preset file the vault lacks: the guide, a base, or a template
#                                 for a kind the vault's guide names (each preset kind when it has no guide yet)
#   guide <kind> <its folder> <the layout's>   the vault's guide puts a kind in another folder than the layout, or
#                                 names a kind the layout lacks, or leaves one out ("-" for the side without it).
#                                 Nothing moves: the vault scripts keep the layout whatever the guide says.
#   row <kind>                    a kind the plugin gained since the vault was built: its guide's table of kinds lacks
#                                 it and there's no template for it, so its template is an add and --write puts the
#                                 preset guide's row for it at the end of that table, changing no other line. A guide
#                                 with no table of kinds gets none.
#   taken <folder>/               such a kind, held back: a folder of the user's sits where it would live, holding
#                                 files (hidden ones aside) and none of that kind's notes, so nothing is made for it
#                                 until they rename theirs
#                                 A kind printed as row or taken gets no guide line; one whose template is there was
#                                 taken out of the guide by the user, and gets only its guide line.
#   no-template <kind>            a kind the vault's guide names that has no template there and no preset
#   daily-format .obsidian/daily-notes.json   Obsidian's Daily notes set with a date format other than
#                                 YYYY/MM/YYYY-MM-DD, so its button makes a second day note beside the one in
#                                 daily/<YYYY>/<MM>/. Left as it is: the settings are the user's.
#   keep .obsidian/               with --obsidian, a vault that has Obsidian's settings already: they're left as they are
# --obsidian, for a vault with no .obsidian/: Obsidian's settings for the layout too, so its own buttons match it:
# daily notes in daily/<YYYY>/<MM>/ from templates/day, templates from templates/, and links updated when a note moves.
# --write makes each folder and copies each file it would add, never over a file that's there, and adds each row to
# the guide, then prints the same.
# A folder or file of yours that the layout doesn't know is never named. Exit 2: a folder or file couldn't be written.
# Usage: vault-layout.sh [--write] [--obsidian] <vault>
write= obsidian=
while :; do
  case $1 in --write) write=1; shift ;; --obsidian) obsidian=1; shift ;; *) break ;; esac
done
[ $# -eq 1 ] || { echo "usage: vault-layout.sh [--write] [--obsidian] <vault>" >&2; exit 1; }
vault=${1%/}
presets=$(dirname "$0")/../../presets/knowledge
nl='
'
# The kinds and folders in a guide's table, "<kind>\t<folder>" a line: the rows under a header whose first cell is Kind.
# A folder is compared without slashes at either end, so `repos`, `/repos/` and `repos/` name one folder.
kinds() {
  [ -f "$1" ] || return 0
  awk -F '|' '!/^\|/ { t = 0; next }
    { k = $2; f = $3; gsub(/`/, "", k); gsub(/^ +| +$/, "", k); gsub(/`/, "", f); gsub(/^ +| +$/, "", f); gsub(/^\/+|\/+$/, "", f) }
    k == "Kind" { t = 1; next }
    t && k !~ /^:?-+:?$/ { print k "\t" f }' "$1"
}
layout=$(kinds "$presets/Vault guide.md")
guide=$vault/Vault\ guide.md
[ -f "$guide" ] && mine=$(kinds "$guide") || mine=$layout
tab=$(printf '\t')

# Kinds the layout has and the vault guide's table lacks, with no template there: new to this vault, a line each in
# new; taken holds "<kind>\t<folder>" for each one whose folder holds the user's files and none of its notes. A guide
# with no table of kinds has nowhere to put a row: none is new.
new= taken=
if [ -f "$guide" ] && [ -n "$mine" ]; then
  while IFS="$tab" read -r k f; do
    [ -n "$k" ] || continue
    printf '%s\n' "$mine" | cut -f1 | grep -qxF "$k" && continue
    [ -e "$vault/templates/$k.md" ] && continue
    top=${f%%/*}
    if [ -n "$top" ] && [ -d "$vault/$top" ] && [ -n "$(find "$vault/$top" -type f ! -path '*/.*' | head -n 1)" ] &&
      ! grep -rqsE --include='*.md' "^type:[[:space:]]*\"?$k\"?[[:space:]]*\$" "$vault/$top"; then
      taken=$taken$k$tab$top$nl
    else new=$new$k$nl
    fi
  done <<EOF
$layout
EOF
fi

# The preset guide's table row for the kind $1.
row_of() {
  awk -F '|' -v K="$1" '/^\|/ { k = $2; gsub(/`/, "", k); gsub(/^ +| +$/, "", k); if (k == K) { print; exit } }' "$presets/Vault guide.md"
}

# Puts the line $1 right after the last row of the vault guide's table of kinds; exit 1 when it has no such table.
add_row() {
  tmp=$(mktemp) || return 1
  ROW=$1 awk -F '|' '
    { line[NR] = $0 }
    /^\|/ { k = $2; gsub(/`/, "", k); gsub(/^ +| +$/, "", k); if (k == "Kind" && !done) t = 1; if (t) last = NR; next }
    t { t = 0; done = 1 }
    END { if (!last) exit 1; for (i = 1; i <= NR; i++) { print line[i]; if (i == last) print ENVIRON["ROW"] } }' "$guide" > "$tmp" &&
    cat "$tmp" > "$guide"
  st=$?; rm -f "$tmp"; return $st
}

adds=
for d in daily templates bases repos features topics people todos plans plans/completed research ideas reviews; do
  [ -d "$vault/$d" ] || adds=$adds$d/$nl
done
[ -f "$guide" ] || adds="${adds}Vault guide.md$nl"
for f in "$presets"/bases/*; do
  [ -f "$f" ] && [ ! -e "$vault/bases/${f##*/}" ] && adds=${adds}bases/${f##*/}$nl
done
missing=
while IFS="$(printf '\t')" read -r k f; do
  [ -n "$k" ] && [ ! -e "$vault/templates/$k.md" ] || continue
  if [ -f "$presets/templates/$k.md" ]; then adds=${adds}templates/$k.md$nl; else missing=$missing$k$nl; fi
done <<EOF
$mine
EOF
for k in $new; do
  [ -f "$presets/templates/$k.md" ] && adds=${adds}templates/$k.md$nl
done
if [ -n "$obsidian" ] && [ ! -d "$vault/.obsidian" ]; then
  adds="${adds}.obsidian/app.json$nl.obsidian/daily-notes.json$nl.obsidian/templates.json$nl"
fi

if [ -n "$write" ]; then
  printf '%s' "$adds" | while IFS= read -r p; do
    t=$vault/$p
    [ -e "$t" ] && continue
    mkdir -p "$(dirname "$t")" && case $p in
      */) mkdir -p "$t" ;;
      .obsidian/app.json) printf '{\n  "alwaysUpdateLinks": true\n}\n' > "$t" ;;
      .obsidian/daily-notes.json) printf '{\n  "folder": "daily",\n  "format": "YYYY/MM/YYYY-MM-DD",\n  "template": "templates/day"\n}\n' > "$t" ;;
      .obsidian/templates.json) printf '{\n  "folder": "templates"\n}\n' > "$t" ;;
      *) cp "$presets/$p" "$t" ;;
    esac || { echo "couldn't write $t" >&2; exit 2; }
  done || exit 2
  for k in $new; do
    r=$(row_of "$k")
    [ -n "$r" ] && add_row "$r" || { echo "couldn't add the $k row to $guide" >&2; exit 2; }
  done
fi

printf '%s' "$adds" | sed 's/^/add	/'
for k in $new; do printf 'row\t%s\n' "$k"; done
printf '%s' "$taken" | awk -F '\t' 'NF == 2 { print "taken\t" $2 "/" }'
# Each kind whose folder differs between the vault's guide and the layout, either side "-" when it lacks the kind.
[ -f "$guide" ] && printf '%s\n' "$layout" | MINE=$mine HELD="$new$(printf '%s' "$taken" | cut -f1)" awk -F '\t' '
  BEGIN { n = split(ENVIRON["MINE"], m, "\n"); for (i = 1; i <= n; i++) if (split(m[i], c, "\t") == 2) { g[c[1]] = c[2]; order[++k] = c[1] }
    n = split(ENVIRON["HELD"], h, "\n"); for (i = 1; i <= n; i++) held[h[i]] = 1 }
  NF == 2 { l[$1] = $2; if ($1 in held) next; if (!($1 in g)) print "guide\t" $1 "\t-\t" $2; else if (g[$1] != $2) print "guide\t" $1 "\t" g[$1] "\t" $2 }
  END { for (i = 1; i <= k; i++) if (!(order[i] in l)) print "guide\t" order[i] "\t" g[order[i]] "\t-" }'
printf '%s' "$missing" | sed 's/^/no-template	/'
grep -qs '"format": *"YYYY/MM/YYYY-MM-DD"' "$vault/.obsidian/daily-notes.json" ||
  { [ -f "$vault/.obsidian/daily-notes.json" ] && printf 'daily-format\t.obsidian/daily-notes.json\n'; }
# --obsidian added nothing only when the vault had Obsidian's settings already.
[ -n "$obsidian" ] && ! printf '%s' "$adds" | grep -q '^\.obsidian/' && printf 'keep\t.obsidian/\n'
exit 0
