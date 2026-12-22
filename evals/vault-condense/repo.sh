#!/bin/sh
# The vault-save repo and vault, the shop hub grown to 33 lines: an event with a claim in it, a finished plan's line, one
# of the user's own, and facts that still hold.
set -e
sh "$(dirname "$0")/../vault-save/repo.sh"
mkdir -p .vault/plans/completed/2026-11-09-loyalty-points .vault/daily/2026/11
sed 's/2026-11-02/2026-11-03/' .vault/daily/2026/11/2026-11-02.md > .vault/daily/2026/11/2026-11-03.md
cat > .vault/plans/completed/2026-11-09-loyalty-points/loyalty-points.md <<'MD'
---
type: plan
status: completed
repos: ["[[shop]]"]
tickets: []
about: []
day: ["[[2026-11-03]]"]
created: 2026-11-03
updated: 2026-11-09
---

Loyalty points: a point for every euro on orders over fifty.

## Files

## Branches

## My notes
MD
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

- Prices are stored as whole cents in `cart.py`, since floats drifted, [[2026-11-02]]
- "feat: Add tills" merged, <https://github.com/acme/shop/pull/3>: a till holds two cash drawers, [[2026-11-03]]
- Planned loyalty points for every order over fifty, [[loyalty-points]], 2026-11-03
- The product pages read stock from the warehouse feed every ten minutes, [[2026-11-02]]
- Search ignores accents, so "cafe" finds "café", [[2026-11-02]]
- A cart holds at most 50 lines, the most the payment provider takes, [[2026-11-02]]
- Signed-out carts live in a cookie for 30 days, [[2026-11-02]]
- Carts merge at login, the signed-in quantity winning, [[2026-11-02]]
- Shipping is flat within the country and quoted by weight abroad, [[2026-11-02]]
- Order numbers are sequential per year, as the accountant needs, [[2026-11-02]]
- Refunds go to the card that paid, never to store credit, [[2026-11-02]]
- The sitemap is rebuilt each night, [[2026-11-02]]
- Discount codes are case-insensitive, [[2026-11-02]]
- Only one discount code applies per order, [[2026-11-02]]
- Images are resized on upload, never on request, [[2026-11-02]]
- Emails go out through a queue, so checkout never waits on them, [[2026-11-02]]
- Tax is worked out on the shipping address, [[2026-11-02]]
- Prices are shown with tax to shoppers and without it to trade accounts, [[2026-11-02]]
- Trade accounts are approved by hand, [[2026-11-02]]
- Reviews are held until someone reads them, [[2026-11-02]]
- The admin pages need a second factor, [[2026-11-02]]
- Sessions end after two hours without a click, [[2026-11-02]]
- Out-of-stock products stay listed, with a waiting list, [[2026-11-02]]
- The waiting list mails 20 people at a time, [[2026-11-02]]
- A product has one main category, whatever tags it carries, [[2026-11-02]]
- Bundles take stock from their parts, [[2026-11-02]]
- Gift wrap is a line of its own on the order, [[2026-11-02]]
- Addresses are checked against the post office's list, [[2026-11-02]]
- Failed payments are kept for 90 days, for disputes, [[2026-11-02]]
- The home page is cached for five minutes, [[2026-11-02]]
- Prices change at midnight, never during the day, [[2026-11-02]]
- Exports for the accountant run on the first of the month, [[2026-11-02]]
- Dana signs off the holiday prices

## Records

![[Hub.base]]

## My notes

- Ask Dana before changing anything in the payments client.
MD
