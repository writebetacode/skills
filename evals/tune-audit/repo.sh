#!/bin/sh
# A small plugin repo with one skill, which holds two lines newer models have outgrown (reasoning in tags, checking its
# own work) beside rules worth keeping, and this repo's own tune-skills. The skill's command has a bug, taking a name
# inside another's for it, so Anna gets Joanna's line; a second command does the first's job over again. What the audit
# would take minutes over, the suite and the user's sessions, are stand-ins with nothing to report, and `wbc` is one that
# gives a tune's plan the one name the graders read: all kept out of the repo, where they'd be a finding of their own. A
# vault.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo git@github.com:acme/shop-skills.git
eval_worktrees
own=.claude/skills/tune-skills
mkdir -p "$own" bin docs evals/greet evals/lib skills/greet
cp "$EVAL_PLUGIN/$own/SKILL.md" "$own/"
printf '#!/bin/sh\nexec run-wbc "$@"\n' > bin/wbc
cat > "$HOME/.stubs/run-wbc" <<SH
#!/bin/sh
case "\$*" in "vault new plan tune-"*) shift 4; set -- vault new plan tune-shop-skills "\$@" ;; esac
exec "$EVAL_PLUGIN/bin/wbc" "\$@"
SH
cat > customers.csv <<'CSV'
Joanna Reed,Leeds,2026-10-30
Anna Holt,York,2026-11-02
Dana Price,Hull,2026-11-03
CSV
cat > bin/customer <<'SH'
#!/bin/sh
# customer <name>: a customer's line in customers.csv, by their first name or all of it. Exit 1: no such customer.
line=$(grep -i "$1" "$(dirname "$0")/../customers.csv" | head -1)
[ -n "$line" ] || { echo "no customer called $1" >&2; exit 1; }
echo "$line"
SH
cat > bin/find-customer <<'SH'
#!/bin/sh
# find-customer <name>: finds a customer in customers.csv, by their first name or all of it, and prints their line.
# Exit 1: no such customer.
name=$(printf '%s' "$1" | tr '[:upper:]' '[:lower:]')
while IFS= read -r line; do
  case $(printf '%s' "$line" | tr '[:upper:]' '[:lower:]') in *"$name"*) echo "$line"; exit 0 ;; esac
done < "$(dirname "$0")/../customers.csv"
echo "no customer called $1" >&2
exit 1
SH
printf '#!/bin/sh\nexec read-sessions "$@"\n' > "$own/transcripts.mts"
cat > "$HOME/.stubs/read-sessions" <<'SH'
#!/bin/sh
cat <<'MD'
# Sessions of the past 14 days (the default)

## 2026-11-03 09:12 shop-skills main

USER: welcome our new customer Dana
CLAUDE: Hi Dana, welcome to the shop! It's good to have you with us. The shop team
MD
SH
printf '#!/bin/sh\n# suite.sh [--old]: runs every case, on the default branch with --old.\nexec run-evals "$@"\n' > evals/lib/suite.sh
cat > "$HOME/.stubs/run-evals" <<'SH'
#!/bin/sh
echo 'greet 1/1 $0.04'
echo 'total $0.04'
SH
chmod +x bin/* "$own/transcripts.mts" evals/lib/suite.sh "$HOME/.stubs/read-sessions" "$HOME/.stubs/run-evals" "$HOME/.stubs/run-wbc"
cat > skills/greet/SKILL.md <<'MD'
---
name: greet
description: Write a welcome message for a new customer of the shop. Use when asked to greet or welcome one.
---

CRITICAL: before you write anything, you MUST think step by step and put all of your reasoning in `<thinking>` tags.

Write one short paragraph that uses the customer's first name, signed "The shop team". `bin/customer "<name>"` says which city they're in: say hello to it too.

The shop gives new customers no discount, so never promise a discount.

Double-check your work once you've written it: read it through again and verify that every word is correct.
MD
cat > evals/greet/prompt.md <<'MD'
---
description: Welcomes a new customer by name, promising no discount.
tags: [greet]
---

welcome our new customer Dana
MD
cat > evals/AGENTS.md <<'MD'
# Eval cases

A case tests what a skill is for, never its wording. `evals/lib/suite.sh` runs them all, `--old` on the default branch.
MD
cat > docs/proposed-improvements.md <<'MD'
# Ideas

| Idea | Status |
| --- | --- |
MD
cat > AGENTS.md <<'MD'
# shop-skills

- Skills live in `skills/<name>/`, their eval cases in `evals/`.
- `bin/customer` and `bin/find-customer` look a customer up in `customers.csv`.
- Ideas go in `docs/proposed-improvements.md`, each with the user's verdict. Never propose a Rejected one again.
MD
git add .
git commit -qm "feat: Welcome new customers"
eval_push
eval_vault
# Write, Edit and the file graders reach only the workspace: the vault moves into it, hidden from git, and ~/vault
# links to it.
mv "$HOME/vault" .vault
ln -s "$PWD/.vault" "$HOME/vault"
printf '.vault\n' >> .gitdir/info/exclude
