#!/bin/sh
# The shop repo on GitHub, and a vault whose shop hub holds a dated claim and the user's own notes.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo git@github.com:acme/shop.git
cat > cart.py <<'PY'
def total(items):
    return round(sum(i["price"] * i["qty"] for i in items))
PY
git add cart.py
git commit -qm "feat: Add cart total"
eval_push
eval_vault
# The vault lives in the workspace, where file graders can read it, behind ~/vault; git ignores it.
mv ~/vault .vault
ln -s "$PWD/.vault" ~/vault
printf '.vault/\n' >> .git/info/exclude
mkdir -p ~/vault/repos ~/vault/daily/2026/11
cat > ~/vault/daily/2026/11/2026-11-02.md <<'MD'
---
type: day
created: 2026-11-02
---

This day's standup and EOD, then the records that link to it.

## Standup

## EOD

## Records

![[Day.base#Records]]

## My notes
MD
cat > ~/vault/repos/shop.md <<'MD'
---
type: repo
origin: git@github.com:acme/shop.git
aliases: []
created: 2026-11-02
updated: 2026-11-02
verified:
---

The storefront: cart, checkout and the product pages.

## Now

- Prices are stored as whole cents in `cart.py`, [[2026-11-02]]

## Records

![[Hub.base]]

## My notes

- Ask Dana before changing anything in the payments client.
MD
