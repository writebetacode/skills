#!/bin/sh
# A tiny shop repo on GitHub whose shipping spec still has the old acceptance-criteria shape, and a vault that says what
# two AI tools are good at, neither of it any use here.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo git@github.com:acme/shop.git
eval_worktrees
cat > shipping.py <<'PY'
FREE_FROM = 50
FLAT_RATE = 5


def shipping_cost(order_total):
    """What an order pays for shipping, in dollars."""
    return 0 if order_total >= FREE_FROM else FLAT_RATE
PY
mkdir -p tests docs/specs
: > tests/__init__.py
cat > tests/test_shipping.py <<'PY'
import unittest

from shipping import shipping_cost


class ShippingTest(unittest.TestCase):
    def test_free_from_fifty(self):
        self.assertEqual(shipping_cost(50), 0)

    def test_flat_rate_below(self):
        self.assertEqual(shipping_cost(49.99), 5)


if __name__ == "__main__":
    unittest.main()
PY
cat > docs/specs/shipping.md <<'MD'
# Shipping

## Why

A shipping charge puts people off small orders, so larger orders ship free.

## What

Every order pays a flat $5 for shipping until it reaches $50, which ships free.

## Acceptance criteria

- An order of $50 or more ships free.
- An order under $50 pays $5.
MD
printf '# shop\n\nTests: `python3 -m unittest`\n' > README.md
git add .
git commit -qm "feat: Add shipping costs"
eval_push
eval_vault
eval_ai_tools
# Write, Edit and the file graders reach only the workspace: the vault moves into it, hidden from git, and ~/vault
# links to it.
mv "$HOME/vault" .vault
ln -s "$PWD/.vault" "$HOME/vault"
printf '.vault\n' >> .gitdir/info/exclude
