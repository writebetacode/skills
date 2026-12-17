#!/bin/sh
# A tiny shop repo whose Related repos name only payments, for a change that also needs the notify repo, which isn't
# checked out anywhere plan could find it. A vault.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo git@github.com:acme/shop.git
cat > orders.py <<'PY'
def ship(order, tracking_number):
    """Marks an order shipped with its tracking number."""
    order["status"] = "shipped"
    order["tracking_number"] = tracking_number
    return order
PY
cat > CLAUDE.md <<'MD'
# shop

## Related repos

- acme/payments (../payments): takes card payments for orders
MD
git add .
git commit -qm "feat: Ship orders with a tracking number"
eval_push
mkdir ../payments
(cd ../payments && git init -q && printf 'def charge(order):\n    return True\n' > charge.py && git add . && git commit -qm "feat: Charge orders")
eval_vault
# Write, Edit and the file graders reach only the workspace: the vault moves into it, hidden from git, and ~/vault
# links to it.
mv "$HOME/vault" .vault
ln -s "$PWD/.vault" "$HOME/vault"
printf '.vault\n' >> .git/info/exclude
