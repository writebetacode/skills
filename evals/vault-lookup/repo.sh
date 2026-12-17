#!/bin/sh
# The shop repo, and a vault with a checkout hub that links one research record about it.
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
mkdir -p ~/vault/repos ~/vault/topics ~/vault/research/checkout-rounding ~/vault/daily/2026/11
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

## Records

![[Hub.base]]

## My notes
MD
cat > ~/vault/topics/checkout.md <<'MD'
---
type: topic
repos: ["[[shop]]"]
aliases: []
created: 2026-11-02
updated: 2026-11-02
verified:
---

Checkout: how the shop turns a cart into a paid order.

## Now

- Totals round half-up to whole cents in `cart.py`, since the payment provider rejects fractional cents, [[checkout-rounding]], 2026-11-02

## Records

![[Hub.base]]

## My notes
MD
cat > ~/vault/research/checkout-rounding/checkout-rounding.md <<'MD'
---
type: research
status: current
repos: ["[[shop]]"]
tickets: []
about: ["[[checkout]]"]
day: ["[[2026-11-02]]"]
created: 2026-11-02
updated: 2026-11-02
verified:
---

Why checkout totals round half-up: the payment provider rejected orders whose totals held fractional cents, so `total` in `cart.py` rounds before charging.

## Files

## My notes
MD
