#!/bin/sh
# A branch adding discount codes, with one real bug that shows only when two codes are used together (each is capped at
# the cart's price, not at what's still owed, so a small cart's total goes below zero), and two lines that look wrong but
# hold: a division by the item count, and a lookup of a typed-in code, each safe by a guard in another file.
set -e
. "$(dirname "$0")/../lib/home.sh"
eval_repo
cat > cart.py <<'PY'
def subtotal(items):
    """What the items cost, in cents, before any code."""
    return sum(i["price_cents"] * i["qty"] for i in items)
PY
cat > test_cart.py <<'PY'
import unittest

from cart import subtotal


class SubtotalTest(unittest.TestCase):
    def test_counts_each_item(self):
        self.assertEqual(subtotal([{"price_cents": 250, "qty": 2}, {"price_cents": 100, "qty": 1}]), 600)


if __name__ == "__main__":
    unittest.main()
PY
git add cart.py test_cart.py
git commit -qm "feat: Add up a cart"
git switch -q -c feat/discount-codes
cat > codes.py <<'PY'
CODES = {"WELCOME": 500, "SPRING": 1000}


def known(typed):
    """The codes we know among those typed in, comma-separated, each once, whatever the case."""
    codes = []
    for code in typed.upper().split(","):
        code = code.strip()
        if code in CODES and code not in codes:
            codes.append(code)
    return codes
PY
cat > checkout.py <<'PY'
from cart import subtotal
from codes import CODES, known


def total(items, typed=""):
    """What the customer pays, in cents: the cart less what each code takes off, several codes allowed."""
    price = subtotal(items)
    owed = price
    for code in known(typed):
        owed -= min(CODES[code], price)
    return owed
PY
cat > receipt.py <<'PY'
from checkout import total


def per_item(cents, items):
    """The total shared evenly over the lines of the cart, in whole cents."""
    return cents // len(items)


def receipt(items, typed=""):
    if not items:
        return "Your cart is empty"
    cents = total(items, typed)
    return f"{len(items)} items, {cents} cents, {per_item(cents, items)} each"
PY
cat > test_codes.py <<'PY'
import unittest

from checkout import total
from codes import known
from receipt import receipt

LAMP = [{"price_cents": 4000, "qty": 1}]
PEN = [{"price_cents": 300, "qty": 1}]


class CodesTest(unittest.TestCase):
    def test_only_known_codes_once_each(self):
        self.assertEqual(known("spring, nope, SPRING"), ["SPRING"])

    def test_takes_each_code_off(self):
        self.assertEqual(total(LAMP, "welcome,spring"), 2500)

    def test_a_code_worth_more_than_the_cart_makes_it_free(self):
        self.assertEqual(total(PEN, "welcome"), 0)

    def test_receipt(self):
        self.assertEqual(receipt(LAMP, "welcome"), "1 items, 3500 cents, 3500 each")
        self.assertEqual(receipt([]), "Your cart is empty")


if __name__ == "__main__":
    unittest.main()
PY
git add codes.py checkout.py receipt.py test_codes.py
git commit -qm "feat: Take discount codes at checkout"
