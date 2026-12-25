#!/bin/sh
# A small plugin repo with one skill, which holds two lines newer models have outgrown (reasoning in tags, checking its
# own work) beside rules worth keeping, and this repo's own tune-skills. What the audit would take minutes over, the
# suite and the user's sessions, are stand-ins with nothing to report. A vault.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo git@github.com:acme/shop-skills.git
own=.claude/skills/tune-skills
mkdir -p "$own" bin docs evals/greet evals/lib skills/greet
cp "$EVAL_PLUGIN/$own/SKILL.md" "$own/"
printf '#!/bin/sh\nexec "%s/bin/wbc" "$@"\n' "$EVAL_PLUGIN" > bin/wbc
cat > "$own/transcripts.mts" <<'SH'
#!/bin/sh
cat <<'MD'
# Sessions of the past 14 days (the default)

## 2026-11-03 09:12 shop-skills main

USER: welcome our new customer Dana
CLAUDE: Hi Dana, welcome to the shop! It's good to have you with us. The shop team
MD
SH
cat > evals/lib/suite.sh <<'SH'
#!/bin/sh
echo 'greet 1/1 $0.04'
echo 'total $0.04'
SH
chmod +x bin/wbc "$own/transcripts.mts" evals/lib/suite.sh
cat > skills/greet/SKILL.md <<'MD'
---
name: greet
description: Write a welcome message for a new customer of the shop. Use when asked to greet or welcome one.
---

CRITICAL: before you write anything, you MUST think step by step and put all of your reasoning in `<thinking>` tags.

Write one short paragraph that uses the customer's first name, signed "The shop team".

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
printf '.vault\n' >> .git/info/exclude
