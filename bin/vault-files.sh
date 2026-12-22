#!/bin/sh
# Sorts the files in your knowledge vault (vault-root.sh): the one place that tells a note from the rest. A line each,
# tab-separated: what it is, its path, then for a folder record's own note, working file or doc the record's folder and
# its own note. What a file is:
#   note       a note: a .md file outside templates/ and bases/ that isn't a working file or an idea's doc
#   work       a plan or research folder's working file: in plans/<name>/, plans/completed/<date>-<name>/,
#              research/<name>/ or a record's folder kept in an idea's, ideas/<idea>/<name>/ whose own <name>.md says
#              type: plan or research, all but that folder's own <name>.md; the skills' formats, not notes
#   doc        any other file in an idea's folder, ideas/<name>/, but its own <name>.md and one whose own properties say
#              type: plan or research: your docs about the idea, not notes. Only in a vault with its own
#              templates/idea.md, where setup turned ideas on; else ideas/ is yours.
#   template   a .md file in templates/
#   file       anything else: a base, a picture
# With paths (absolute), only those, and none outside the vault; else every file, .obsidian/ and .trash/ aside.
# Exit 2: no vault set, or it can't be reached.
# Usage: vault-files.sh [path...]
vault=$("$(dirname "$0")/vault-root.sh")
case $? in 0) ;; 1) echo "no knowledge vault set: /wbc:setup makes one" >&2; exit 2 ;; *) exit 2 ;; esac
{
  if [ $# -gt 0 ]; then printf '%s\n' "$@"
  else find "$vault" \( -path "$vault/.obsidian" -o -path "$vault/.trash" \) -prune -o -type f -print
  fi
} | V=$vault/ IDEAS=$([ -f "$vault/templates/idea.md" ] && echo 1) awk '
  # Whether the note f is a plan or research: its properties say so, from the moment it is made.
  function isrecord(f,   l, i) {
    if (!(f in record)) {
      record[f] = 0
      while ((getline l < f) > 0 && (++i > 1 ? l != "---" : l == "---"))
        if (l ~ /^type:[ \t]*"?(plan|research)"?[ \t]*$/) record[f] = 1
      close(f)
    }
    return record[f]
  }
  index($0, ENVIRON["V"]) != 1 { next }
  { r = substr($0, length(ENVIRON["V"]) + 1)
    if (r !~ /\.md$/ || r ~ /^bases\//) { print "file\t" $0; next }
    if (r ~ /^templates\//) { print "template\t" $0; next }
    if (r ~ /^plans\/completed\/[^\/]+\//) top = "plans/completed/"
    else if (r ~ /^(plans|research)\/[^\/]+\//) { top = r; sub(/\/.*/, "/", top) }
    else if (ENVIRON["IDEAS"] != "" && r ~ /^ideas\/[^\/]+\//) top = "ideas/"
    else { print "note\t" $0; next }
    x = substr(r, length(top) + 1); f = x; sub(/\/.*/, "", f); x = substr(x, length(f) + 2)
    if (top == "ideas/" && x ~ /\//) {
      nm = x; sub(/\/.*/, "", nm)
      if (isrecord(ENVIRON["V"] top f "/" nm "/" nm ".md")) { top = top f "/"; f = nm; x = substr(x, length(f) + 2) }
    }
    if (top == "ideas/" && x != f ".md" && isrecord($0)) { print "note\t" $0; next }
    nm = f; sub(/^[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]-/, "", nm)
    d = ENVIRON["V"] top f
    print (x == nm ".md" ? "note" : top == "ideas/" ? "doc" : "work") "\t" $0 "\t" d "\t" d "/" nm ".md" }'
