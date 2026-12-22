#!/bin/sh
# The vault-save repo and vault, the shop hub holding a line the prompt overturns.
set -e
sh "$(dirname "$0")/../vault-save/repo.sh"
cat > .vault/repos/shop.md <<'MD'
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
- Checkout totals round down to whole cents, as the old till did, [[2026-11-02]]

## Records

![[Hub.base]]

## My notes

- Ask Dana before changing anything in the payments client.
MD
