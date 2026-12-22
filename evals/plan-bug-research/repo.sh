#!/bin/sh
# A tiny shop repo whose cart shows sale items above full price: the cart only sums, the sale maths in pricing.py adds
# the discount instead of taking it off. A vault.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo git@github.com:acme/shop.git
eval_worktrees
cat > pricing.py <<'PY'
SALE_PERCENT = 20


def line_price(item):
    """What one cart line costs, in dollars: price times quantity, less the sale discount for sale items."""
    price = item["price"] * item["qty"]
    if item.get("on_sale"):
        price = price * (1 + SALE_PERCENT / 100)
    return round(price, 2)
PY
cat > cart.py <<'PY'
from pricing import line_price


def cart_total(items):
    """The cart's total, in dollars."""
    return sum(line_price(item) for item in items)


def render(items):
    """The total line the cart page shows."""
    return f"Total: ${cart_total(items):.2f}"
PY
mkdir tests
: > tests/__init__.py
cat > tests/test_cart.py <<'PY'
import unittest

from cart import render


class CartTest(unittest.TestCase):
    def test_full_price_total(self):
        self.assertEqual(render([{"price": 10, "qty": 2}]), "Total: $20.00")


if __name__ == "__main__":
    unittest.main()
PY
printf '# shop\n\nTests: `python3 -m unittest`\n' > README.md
git add .
git commit -qm "feat: Add cart totals with sale prices"
eval_push
eval_vault
# Write, Edit and the file graders reach only the workspace: the vault moves into it, hidden from git, and ~/vault
# links to it.
mv "$HOME/vault" .vault
ln -s "$PWD/.vault" "$HOME/vault"
printf '.vault\n' >> .gitdir/info/exclude
