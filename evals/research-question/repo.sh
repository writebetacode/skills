#!/bin/sh
# A small shop repo where a discount code's path runs through three files: codes on offer, the discount (capped at
# 50%), then the cart's total (discount before the free-shipping check). Two commits, so the checkout's HEAD reflog
# holds exactly two lines until something moves it.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo
mkdir shop tests
: > shop/__init__.py
: > tests/__init__.py
cat > shop/codes.py <<'PY'
"""Discount codes on offer: percent off, and the last day each one works."""
from datetime import date

CODES = {
    "WELCOME10": {"percent": 10, "until": date(2030, 1, 31)},
    "SPRING25": {"percent": 25, "until": date(2026, 5, 31)},
    "STAFF60": {"percent": 60, "until": date(2030, 12, 31)},
}
PY
cat > shop/discounts.py <<'PY'
"""Turns a discount code into money off a cart's subtotal."""
from datetime import date

from shop.codes import CODES

MAX_PERCENT = 50


def discount(subtotal, code, today=None):
    """Money off `subtotal` for `code`; 0 for an unknown or expired code."""
    entry = CODES.get(code.strip().upper())
    if entry is None:
        return 0
    if (today or date.today()) > entry["until"]:
        return 0
    percent = min(entry["percent"], MAX_PERCENT)
    return round(subtotal * percent / 100, 2)
PY
cat > shop/cart.py <<'PY'
"""A cart's total: items, then the discount, then shipping."""
from shop.discounts import discount

FREE_SHIPPING_FROM = 40
SHIPPING = 4.99


def total(items, code=None):
    subtotal = sum(i["price"] * i["qty"] for i in items)
    if code:
        subtotal -= discount(subtotal, code)
    shipping = 0 if subtotal >= FREE_SHIPPING_FROM else SHIPPING
    return round(subtotal + shipping, 2)
PY
cat > tests/test_cart.py <<'PY'
import unittest

from shop.cart import total


class TotalTest(unittest.TestCase):
    def test_code_any_case(self):
        self.assertEqual(total([{"price": 30, "qty": 2}], code="welcome10"), 54.0)

    def test_small_order_pays_shipping(self):
        self.assertEqual(total([{"price": 10, "qty": 1}]), 14.99)


if __name__ == "__main__":
    unittest.main()
PY
printf '# shop\n\nTests: `python3 -m unittest`\n' > README.md
printf '__pycache__/\n' > .gitignore
git add .
git commit -qm "feat: Add cart totals"
cat >> README.md <<'MD'

Discount codes live in `shop/codes.py`.
MD
git commit -qam "docs: Say where discount codes live"
